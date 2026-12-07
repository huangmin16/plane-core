import { expect, it } from "vitest"
import { createOfficialClient } from "../../src/api/railway/client"
import { createRailwaySupplier } from "../../src/api/railway/supplier"
import { managedOrderTicket } from "../../src/api/railway/order-management"

it("按结账日采集订改退，并保留各类票款及订单归属", async () => {
  const detail = { sequenceNo: "O1", ticketNo: "T1", statisticsDetailDate: "20261031", ticketPrice: 10000 }
  const client = createOfficialClient(async ({ url, body }) => {
    expect(body).toMatchObject({ statisticsDate: "20261101", queryType: "1" })
    const amounts = url.includes("ReturnTicket")
      ? { returnTotal: 9000, returnCost: 1000 }
      : url.includes("ResignTicket")
        ? { resignTicketPrice: 11000, actualPayment: 1000 }
        : {}
    return { status: true, data: { pageNum: "0", totalPage: "1", content: [{ ...detail, ...amounts }] } }
  })
  const [sale, refund, resign] = await createRailwaySupplier(client).orderManagementDay("C", "20261101")
  expect(sale).toMatchObject({ kind: "sale", fields: { ticketPrice: 10000, statisticsDetailDate: "20261031" } })
  expect(refund).toMatchObject({ kind: "refund", fields: { returnTotal: 9000, returnCost: 1000 } })
  expect(resign).toMatchObject({ kind: "resign", fields: { resignTicketPrice: 11000, actualPayment: 1000 } })
  const owners = [{ settlementOwners: { O1: "group" as const } }, { settlementOwners: { O1: "bank" as const } }, {}]
  expect(owners.map((local) => managedOrderTicket(sale, "20261101", "20261031", local).owner)).toEqual([
    "group",
    "bank",
    "other"
  ])
})

it("按结账日期合并出票费用和各分类 API 实付费用，保留零值", async () => {
  const client = createOfficialClient(async ({ url, body }) => {
    if (url.includes("RealTimeCash")) return { status: true, data: {} }
    let content: unknown[] = []
    if (url.includes("queryTicketPriceTotal")) {
      content = [{ statisticsDate: "20261101", statisticsFlag: "2" }]
    }
    if (url.includes("queryServiceFeeDayTotal")) {
      expect(body.queryType).toBe("2")
      content = [{ statisticsDate: "20261101", serviceFeeTotal: "0", statisticsFlag: "3" }]
    }
    if (url.includes("queryApiDailySummary")) {
      expect(body.startDate).toBe("20261031")
      content = [0, 1.5].map((realServiceFee) => ({ statisticsDate: "20261101", realServiceFee }))
    }
    return { status: true, data: { pageNum: "0", totalPage: content.length ? "1" : "0", content } }
  })
  const result = await createRailwaySupplier(client).accountMonth("C", "202611")
  expect(result.dailyCosts[0]).toMatchObject({
    serviceFen: 0,
    apiFen: 1.5,
    serviceStatisticsFlags: ["3"],
    ticketStatisticsFlags: ["2"]
  })
})
