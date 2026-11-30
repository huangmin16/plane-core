import { expect, it } from "vitest"
import { createOfficialClient } from "../../src/api/railway/client"
import { createRailwaySupplier } from "../../src/api/railway/supplier"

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
