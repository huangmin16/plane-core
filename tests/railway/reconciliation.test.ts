import { describe, expect, it, vi } from "vitest"
import { createOfficialClient, monthDates, type OfficialRequest } from "../../src/api/railway/client"
import {
  compareSnapshot,
  feedbackPayload,
  shanghaiDate,
  type CheckSnapshot
} from "../../src/api/railway/reconciliation"
import { createRailwaySupplier } from "../../src/api/railway/supplier"
import { registerRailwayInvoiceSync } from "../../src/api/railway/service"

const filter = { companyNo: "C", date: "20260102" }
const sale = { sequenceNo: "O", ticketNo: "T", kind: "sale" as const, fields: { ticketPrice: "3500" } }
const snapshot: CheckSnapshot = { revision: "r1", complete: true, official: [sale], local: [sale] }

describe("12306 日对账", () => {
  it("按订单日期发送回执，并区分本地缺失和金额异常", () => {
    expect(feedbackPayload("settlement", filter, { ...snapshot, local: [] })).toEqual({
      companyNo: "C",
      serviceType: "03",
      statisticsFlag: "1",
      ticketDetailDate: "20260102",
      exceptionTicketMessages: [{ sequenceNo: "O", ticketNo: "T", ticketType: "1", exceptionType: "1" }]
    })
    const changed = { ...sale, fields: { ticketPrice: 3501 } }
    expect(compareSnapshot("settlement", { ...snapshot, local: [changed] })[0].code).toBe("3")
    expect(feedbackPayload("settlement", filter, snapshot).statisticsFlag).toBe("2")
  })

  it("不完整、空账、重复记录或缺失金额不能生成通过回执", () => {
    expect(() => feedbackPayload("settlement", filter, { ...snapshot, complete: false })).toThrow("完整")
    expect(() => feedbackPayload("settlement", filter, { ...snapshot, official: [], local: [] })).toThrow("无核对明细")
    expect(() => feedbackPayload("settlement", filter, { ...snapshot, local: [sale, sale] })).toThrow("重复")
    expect(() => feedbackPayload("settlement", filter, { ...snapshot, local: [{ ...sale, fields: {} }] })).toThrow(
      "缺失"
    )
  })

  it("按结账日期采集后按订单日期归档，三个票款来源均查询", async () => {
    const transport = vi.fn(async ({ url }: { url: string }) => ({
      status: true as const,
      data: {
        pageNum: "0",
        totalPage: "1",
        content: url.includes("querySale")
          ? [
              { sequenceNo: "O", ticketNo: "T", ticketPrice: "3500", statisticsDetailDate: filter.date },
              { sequenceNo: "O2", ticketNo: "T2", ticketPrice: "3500", statisticsDetailDate: "20260103" }
            ]
          : []
      }
    }))
    const supplier = createRailwaySupplier(createOfficialClient(transport))
    await expect(supplier.settlement(filter, ["20260104"])).resolves.toEqual([sale])
    expect(transport).toHaveBeenCalledTimes(3)
  })

  it("官方业务结果为 false 时不返回已接受", async () => {
    const supplier = createRailwaySupplier(createOfficialClient(async () => ({ status: true, data: "false" })))
    await expect(supplier.feedback("settlement", filter, snapshot)).rejects.toThrow("未确认")
  })
})

it("发票日任务记录失败并继续同步下一企业", async () => {
  let run: (() => Promise<void>) | undefined
  const sync = vi.fn().mockRejectedValueOnce(new Error("不可用")).mockResolvedValueOnce(undefined)
  const recordFailure = vi.fn()
  registerRailwayInvoiceSync({
    daily: (options, work) => {
      expect(options.timeZone).toBe("Asia/Shanghai")
      run = work
    },
    dueInvoiceDays: async () => [filter, { ...filter, companyNo: "D" }],
    sync,
    recordFailure
  })
  await run!()
  expect(sync).toHaveBeenCalledTimes(2)
  expect(recordFailure).toHaveBeenCalledOnce()
})

describe("按日查询预付款变动", () => {
  it("按同一日期查询并保留动账、账期、金额和余额字段", async () => {
    const ledger = {
      tradeDate: filter.date,
      accountStartDate: "20260101",
      accountEndDate: "20260101",
      incomeExpenses: "2",
      tradeTotal: "27780",
      accountCash: "24563000"
    }
    const transport = vi.fn(async ({ url }: { url: string }) => ({
      status: true as const,
      data: url.includes("queryPrepaymentRealTimeCash")
        ? { realTimeCash: "24563000" }
        : { pageNum: 0, pageSize: 100, totalElements: 1, content: [ledger] }
    }))
    const supplier = createRailwaySupplier(createOfficialClient(transport))
    const day = await supplier.prepayment(filter)
    expect(day.balance.realTimeCash).toBe("24563000")
    expect(day.ledger).toEqual([ledger])
    expect(transport).toHaveBeenCalledTimes(5)
    expect(transport).toHaveBeenCalledWith(
      expect.objectContaining({
        url: expect.stringContaining("queryPrepaymentDetail"),
        body: expect.objectContaining({ startDate: filter.date, endDate: filter.date })
      })
    )
  })

  it("汇总所选统计日票款、服务费和 API 应付费用", async () => {
    const transport = vi.fn(async ({ url }: OfficialRequest) => {
      if (url.includes("queryPrepaymentRealTimeCash"))
        return { status: true as const, data: { realTimeCash: "24563000" } }
      const row = { statisticsDate: filter.date }
      const content = url.includes("queryTicketPriceTotal")
        ? [{ ...row, netTicketPrice: "-100" }]
        : url.includes("queryServiceFeeDayTotal")
          ? [
              { ...row, serviceFeeTotal: "100" },
              { ...row, serviceFeeTotal: "300" }
            ]
          : url.includes("queryApiDailySummary")
            ? [
                { ...row, realServiceFee: 12.5 },
                { ...row, realServiceFee: 0 },
                { statisticsDate: "20260103", realServiceFee: 60 }
              ]
            : []
      return { status: true as const, data: { pageNum: 0, totalPage: 1, content } }
    })
    const day = await createRailwaySupplier(createOfficialClient(transport)).prepayment(filter)
    expect(day.dailyCosts).toEqual({ ticketFen: -100, serviceFen: 400, apiFen: 12.5 })
  })

  it("当天暂无动账记录时仍返回实时余额", async () => {
    const transport = vi.fn(async ({ url }: { url: string }) => ({
      status: true as const,
      data: url.includes("queryPrepaymentRealTimeCash")
        ? { realTimeCash: "24563000" }
        : { pageNum: 0, totalPage: 0, content: [] }
    }))
    const supplier = createRailwaySupplier(createOfficialClient(transport))
    const day = await supplier.prepayment({ ...filter, date: shanghaiDate() })
    expect(day.balance.realTimeCash).toBe("24563000")
    expect(day.ledger).toEqual([])
  })
})

describe("按对账月份查询服务费", () => {
  it("按完整自然月查询对账费用，保留上月订单和账期", async () => {
    const orderDate = "20240131"
    const settlementDate = "20240201"
    const transport = vi.fn(async ({ url }: OfficialRequest) => {
      let content: Record<string, unknown>[] = [{ statisticsDate: settlementDate }]
      if (url.includes("queryServiceFeeDayTotal")) {
        content = [{ statisticsDate: settlementDate, statisticsDetailDate: orderDate, serviceFeeTotal: "600" }]
      } else if (url.includes("queryApiServiceFeeTotal")) {
        content = [{ statisticsDate: settlementDate, statisticsPeriodStart: "20240101", realServiceFee: 12.5 }]
      } else if (url.includes("queryServiceFeeDetail")) {
        content = [
          {
            statisticsDate: settlementDate,
            statisticsDetailDate: orderDate,
            sequenceNo: "O",
            ticketNo: "T",
            serviceFee: "600"
          }
        ]
      }
      return { status: true as const, data: { pageNum: 0, totalPage: 1, content } }
    })
    const result = await createRailwaySupplier(createOfficialClient(transport)).feeMonth("C", "202402")
    expect(monthDates("202402")).toEqual({ startDate: "20240201", endDate: "20240229" })
    expect(() => monthDates("202413")).toThrow()
    expect(result.serviceDay[0]).toMatchObject({ statisticsDetailDate: orderDate, serviceFeeTotal: "600" })
    expect(result.serviceTotal).toHaveLength(1)
    expect(result.apiTotal[0]).toMatchObject({ realServiceFee: 12.5, statisticsPeriodStart: "20240101" })
    expect(result.service[0].ticketNo).toBe("T")
    const requests = transport.mock.calls.map(([request]) => request)
    const bounds = (name: string) => requests.find(({ url }) => url.includes(name))?.body
    expect(bounds("queryServiceFeeDayTotal")).toMatchObject({
      queryType: "2",
      startDate: "20240201",
      endDate: "20240229"
    })
    expect(bounds("queryServiceFeeTotal")).toMatchObject({ startDate: "20240201", endDate: "20240229" })
    expect(bounds("queryApiServiceFeeTotal")).toMatchObject({ startDate: "20240201", endDate: "20240229" })
    expect(bounds("queryApiDailySummary")).toMatchObject({ startDate: "20240131", endDate: "20240228" })
    expect(bounds("queryServiceFeeDetail")).toMatchObject({ queryType: "1", startDate: orderDate, endDate: orderDate })
  })
})

it("账户总览按整月查询，并将费用归入各自对账日期", async () => {
  const transport = vi.fn(async ({ url }: OfficialRequest) => {
    if (url.includes("queryPrepaymentRealTimeCash"))
      return { status: true as const, data: { realTimeCash: "24563000" } }
    const content = url.includes("queryTicketPriceTotal")
      ? [
          {
            statisticsDate: "20240201",
            netTicketPrice: "100",
            ticketPriceSaleTotal: "160",
            ticketPriceReturnTotal: "30",
            returnCostTotal: "10",
            resignCostTotal: "20"
          },
          { statisticsDate: "20240229", netTicketPrice: "50" },
          { statisticsDate: "20240301", netTicketPrice: "999" }
        ]
      : url.includes("queryPrepaymentDetail")
        ? [
            { tradeDate: "20240201", accountCash: "9800" },
            { tradeDate: "20240201", accountCash: "9900" },
            { tradeDate: "20240229", accountCash: "9675" }
          ]
        : []
    return { status: true as const, data: { pageNum: 0, totalPage: 1, content } }
  })
  const account = await createRailwaySupplier(createOfficialClient(transport)).accountMonth("C", "202402")
  expect(account.dailyCosts).toHaveLength(29)
  expect(account.dailyCosts[0]).toMatchObject({
    date: "20240201",
    ticketFen: 100,
    bookingFen: 160,
    refundFen: 30,
    refundFeeFen: 10,
    changeFeeFen: 20,
    accountCash: "9800"
  })
  expect(account.dailyCosts[1].accountCash).toBeUndefined()
  expect(account.dailyCosts[28]).toMatchObject({ date: "20240229", ticketFen: 50, accountCash: "9675" })
  expect(transport).toHaveBeenCalledWith(
    expect.objectContaining({
      url: expect.stringContaining("queryPrepaymentDetail"),
      body: expect.objectContaining({ startDate: "20240201", endDate: "20240229" })
    })
  )
})
