import { expect, it } from "vitest"
import { editServiceFee } from "../../src/api/railway/service-fee-edit"
import type { CheckSnapshot } from "../../src/api/railway/reconciliation"
import { summarizeServiceFeeDay, reviewServiceFeeOrders } from "../../src/api/railway/service-fee-review"
import { createOfficialClient } from "../../src/api/railway/client"
import { createRailwaySupplier } from "../../src/api/railway/supplier"

it("修改指定车票服务费并清除对应订单标记，拒绝旧版本及已提交日账", () => {
  const snapshot: CheckSnapshot = {
    revision: "r1",
    complete: true,
    settlementOwners: { O: "group" },
    official: [],
    local: [{ sequenceNo: "O", ticketNo: "T", fields: { serviceFee: 100 } }],
    markedOrderIds: ["O", "OTHER"]
  }
  const edit = { revision: "r1", sequenceNo: "O", ticketNo: "T", amountFen: 0 }
  const updated = editServiceFee(snapshot, edit)
  expect(updated.local[0].fields.serviceFee).toBe(0)
  expect(updated.markedOrderIds).toEqual(["OTHER"])
  expect(snapshot.local[0].fields.serviceFee).toBe(100)
  expect(() => editServiceFee(snapshot, { ...edit, revision: "old" })).toThrow()
  expect(() => editServiceFee(snapshot, { ...edit, amountFen: -1 })).toThrow()
  expect(() => editServiceFee(snapshot, { ...edit, ticketNo: "missing" })).toThrow()
  expect(() => editServiceFee({ ...snapshot, feedback: { result: "1", message: "ok" } }, edit)).toThrow()
  expect(() => editServiceFee({ ...snapshot, settlementOwners: { O: "bank" } }, edit)).toThrow("仅集团")
})

it("按订单日期读取服务费日总额，保留官方字段并核对收费次数和金额", async () => {
  const official = {
    companyNo: "C",
    serviceType: "03",
    serviceTypeDetail: "1",
    serviceFee: "100",
    statisticsDetailDate: "20261001",
    statisticsDate: "20261101",
    statisticsFlag: "0",
    serviceFeeTotal: "300",
    serviceNumTotal: "3"
  }
  const supplier = createRailwaySupplier(
    createOfficialClient(async ({ url, body }) => {
      expect(url).toContain("/queryServiceFeeDayTotal/v0.1")
      expect(body).toMatchObject({
        queryType: "1",
        serviceType: "03",
        serviceTypeDetail: "1",
        startDate: "20261001",
        endDate: "20261031"
      })
      return { status: true, data: { totalPage: "1", pageNum: "0", content: [official] } }
    })
  )
  const [summary] = await supplier.serviceFeeSummary("C", "202610")
  const group = { sequenceNo: "G", ticketNo: "T1", fields: { serviceFee: 100 } }
  const bank = { sequenceNo: "B", ticketNo: "T2", fields: { serviceFee: 200 } }
  const settlementOwners = { G: "group", B: "bank" } as const
  const local = { rows: [group, bank], complete: true, settlementOwners }
  expect(summarizeServiceFeeDay("20261001", local, summary)).toMatchObject({
    status: "核对异常",
    amountMismatch: false,
    countMismatch: true,
    officialFields: {
      companyNo: "C",
      serviceType: "03",
      serviceTypeDetail: "1",
      serviceFee: "100",
      statisticsDate: "20261101",
      statisticsFlag: "0"
    },
    sources: { group: { amount: 100, count: 1 }, bank: { amount: 200, count: 1 } }
  })
  expect(summarizeServiceFeeDay("20261001", local).status).toBe("待对账")
  const orders = reviewServiceFeeOrders("20261001", {
    revision: "r1",
    complete: true,
    settlementOwners,
    local: [group, bank],
    official: [group, { ...bank, fields: { serviceFee: 220 } }]
  })
  expect(orders.find((order) => order.owner === "bank")?.tickets).toEqual([
    { ticketNo: "T2", official: 220, local: 200, abnormal: true, fields: {} }
  ])
})

it("出票服务费明细保留官方车票字段，乘车人信息只返回加密标识", async () => {
  const official = {
    companyNo: "C",
    serviceType: "03",
    serviceTypeDetail: "1",
    sequenceNo: "O",
    ticketNo: "T",
    serviceFee: "800",
    trainCode: "G12",
    coachNo: "03",
    seatNo: "08A",
    seatTypeCode: "O",
    statisticsDetailDate: "20261001",
    statisticsDate: "20261101",
    statisticsFlag: "3",
    allEncStr: "demo-passenger-ciphertext"
  }
  const supplier = createRailwaySupplier(
    createOfficialClient(async ({ url, body }) => {
      expect(url).toContain("/queryServiceFeeDetail/v0.1")
      expect(body).toMatchObject({ queryType: "1", serviceType: "03", serviceTypeDetail: "1" })
      return { status: true, data: { totalPage: "1", pageNum: "0", content: [official] } }
    })
  )
  const date = "20261001"
  const [ticket] = await supplier.serviceFees({ companyNo: "C", date })
  expect(ticket.fields).not.toHaveProperty("allEncStr")
  const [order] = reviewServiceFeeOrders(date, {
    revision: "r1",
    complete: true,
    settlementOwners: { O: "group" },
    official: [ticket],
    local: []
  })
  expect(order.tickets[0]).toMatchObject({
    ticketNo: "T",
    orderDate: date,
    official: 800,
    abnormal: true,
    fields: {
      companyNo: "C",
      serviceType: "03",
      serviceTypeDetail: "1",
      trainCode: "G12",
      coachNo: "03",
      seatNo: "08A",
      seatTypeCode: "O",
      statisticsDate: "20261101",
      statisticsFlag: "3",
      hasEncryptedPassenger: "1"
    }
  })
})
