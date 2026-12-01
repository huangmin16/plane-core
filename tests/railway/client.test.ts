import { describe, expect, it, vi } from "vitest"
import {
  buildTicketQuery,
  createOfficialClient,
  officialDate,
  quarterCallDates,
  settlementQuarters,
  syncTicketDay,
  type OfficialRequest,
  type OfficialResponse
} from "../../src/api/railway/client"

it("账期从本年第 1 季度列到当前季度，并覆盖每个季度的完整日期范围", () => {
  expect(settlementQuarters("20280101")).toEqual([
    {
      value: 1,
      label: "2028 年第 1 季度",
      months: ["202801", "202802", "202803"],
      startDate: "20280101",
      endDate: "20280331"
    }
  ])
  expect(settlementQuarters("20260401").map(({ value }) => value)).toEqual([1, 2])
  const quarters = settlementQuarters("20261201")
  expect(quarters.map(({ value }) => value)).toEqual([1, 2, 3, 4])
  expect(quarters[3]).toMatchObject({
    months: ["202610", "202611", "202612"],
    startDate: "20261001",
    endDate: "20261231"
  })
})

it("调用日期默认覆盖可查询的季度范围，自选日期不得跨季度或晚于昨日", () => {
  const [first, second] = settlementQuarters("20260520")
  expect(quarterCallDates(first, "20260519")).toEqual({ startDate: "20260101", endDate: "20260331" })
  expect(quarterCallDates(second, "20260519")).toEqual({ startDate: "20260401", endDate: "20260519" })
  expect(quarterCallDates(second, "20260519", ["20260428", "20260510"])).toEqual({
    startDate: "20260428",
    endDate: "20260510"
  })
  expect(() => quarterCallDates(second, "20260331")).toThrow("暂无")
  expect(() => quarterCallDates(second, "20260519", ["20260331", "20260401"])).toThrow("账期")
  expect(() => quarterCallDates(second, "20260519", ["20260519", "20260520"])).toThrow("昨日")
})

const page = (
  index: number,
  total: number,
  content: unknown[] = [{ ticketNo: "T" + index }]
): OfficialResponse<unknown> => ({
  status: "true",
  data: { pageNum: String(index), totalPage: String(total), content }
})

describe("官方接口查询与分页同步", () => {
  it("未配置安全适配器不发送请求且不伪造结果", async () => {
    await expect(
      createOfficialClient().queryOrder({ companyNo: "C", queryType: "1", sequenceNo: "O", queryClass: "5" })
    ).rejects.toThrow("未发送请求")
  })
  it("按官方订单号查询使用v0.5及官方参数", async () => {
    const transport = vi.fn(async () => ({ status: true as const, data: [{ sequenceNo: "O", tmcTicketInfos: [] }] }))
    const result = await createOfficialClient(transport).queryOrder({
      companyNo: "C",
      queryType: "1",
      sequenceNo: "O",
      queryClass: "5"
    })
    expect(result[0].sequenceNo).toBe("O")
    expect(transport.mock.calls[0]).toEqual([
      {
        url: "https://api.12306.cn/tmc/test/train/order/queryMyOrder/v0.5",
        method: "POST",
        body: { companyNo: "C", queryType: "1", sequenceNo: "O", queryClass: "5" }
      }
    ])
  })
  it("从0逐页采集，三个来源全部完整后返回快照", async () => {
    const requests: OfficialRequest[] = []
    const client = createOfficialClient(async (request) => {
      requests.push(request)
      return page(Number(request.body.pageNum), 2)
    })
    const result = await syncTicketDay(client, "C", "20261028")
    expect(result.complete).toBe(true)
    expect(result.sources.map((s) => s.rows.length)).toEqual([2, 2, 2])
    expect(requests.map((r) => r.body.pageNum)).toEqual(["0", "1", "0", "1", "0", "1"])
    expect(requests.every((r) => r.body.statisticsDate === "20261028")).toBe(true)
  })
  it("缺页或分页变化拒绝发布完整快照", async () => {
    const client = createOfficialClient(async (request) => page(0, request.body.pageNum === "0" ? 2 : 3))
    await expect(syncTicketDay(client, "C", "20261028")).rejects.toThrow("分页")
  })
  it("接口失败字符串false不能当成功，分页失败不返回部分成功", async () => {
    const client = createOfficialClient(async (request) =>
      request.body.pageNum === "0" ? page(0, 2) : { status: "false", errorMsg: "采集失败", data: null }
    )
    await expect(syncTicketDay(client, "C", "20261028")).rejects.toThrow("采集失败")
  })
  it("官方零记录可完整采集，非空记录不能声明零页", async () => {
    await expect(createOfficialClient(async () => page(0, 0, [])).collectPages("sale", {})).resolves.toEqual([])
    await expect(createOfficialClient(async () => page(0, 0)).collectPages("sale", {})).rejects.toThrow()
  })
  it("按官方日期与线下窗口验证，不发送非法查询", async () => {
    expect(() => officialDate("20260230")).toThrow()
    expect(() => buildTicketQuery("", "20261028")).toThrow()
    const transport = vi.fn(async () => page(0, 0, []))
    const client = createOfficialClient(transport)
    expect(() => client.queryOffline("paperSale", "C", "20261001", "20261004")).toThrow("窗口")
    expect(transport).not.toHaveBeenCalled()
    await client.queryOffline("paperSale", "C", "20261001", "20261003")
    expect(transport).toHaveBeenCalledOnce()
  })
})

it("预付款明细仅返回 totalElements 时按实际页容量读完", async () => {
  const transport = vi.fn(async (request: OfficialRequest) => ({
    status: true as const,
    data: {
      pageNum: Number(request.body.pageNum),
      pageSize: 1,
      totalElements: 2,
      content: [{ page: request.body.pageNum }]
    }
  }))
  await expect(createOfficialClient(transport).queryLedger("C", "20261130", "20261130")).resolves.toEqual([
    { page: "0" },
    { page: "1" }
  ])
  expect(transport).toHaveBeenCalledTimes(2)
})
