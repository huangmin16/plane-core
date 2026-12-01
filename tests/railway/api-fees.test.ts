import { expect, it } from "vitest"
import { apiFeePage } from "../../src/api/railway/api-fees"
import { createOfficialClient, type OfficialRequest } from "../../src/api/railway/client"
import { createRailwaySupplier } from "../../src/api/railway/supplier"

it("API 服务费按 v0.2 日统计字段分页，调用明细用于上方的接口类型汇总", async () => {
  const requests: OfficialRequest[] = []
  const billing = { companyNo: "C", apiClass: "2", statisticsDetailDate: "20261001" }
  const summary = {
    ...billing,
    statisticsDate: "20261002",
    serviceFee: "0.5",
    requestSuccess: 3,
    requestTotal: 7,
    deductCount: 1,
    realServiceFee: 1,
    apiCallCount: 2
  }
  const supplier = createRailwaySupplier(
    createOfficialClient(async (request) => {
      requests.push(request)
      const pageNum = String(request.body.pageNum)
      if (request.url.includes("queryApiDailySummary")) {
        return {
          status: true,
          data: {
            pageNum,
            totalPage: "2",
            content:
              pageNum === "0"
                ? Array.from({ length: 10 }, (_, index) => ({
                    ...billing,
                    statisticsDetailDate: "202610" + String(index + 2).padStart(2, "0"),
                    serviceFee: 4
                  }))
                : [{ ...summary, apiType: "3", apiUrl: "/demo" }]
          }
        }
      }
      const detail = { ...billing, apiUrl: "/demo", apiType: "3", requestSuccess: 3, requestTotal: 7 }
      return {
        status: true,
        data: {
          pageNum,
          totalPage: "2",
          content:
            pageNum === "0"
              ? Array.from({ length: 10 }, (_, index) => ({
                  ...detail,
                  apiUrl: `/demo-${index}`,
                  apiType: "2",
                  statisticsDetailDate: "20261002",
                  requestSuccess: 1
                }))
              : [detail]
        }
      }
    })
  )
  const result = await supplier.apiFees("C", {
    startDate: "20261001",
    endDate: "20261031",
    apiClass: "2",
    page: 2
  })
  expect(result).toMatchObject({
    page: 2,
    pageSize: 10,
    totalPages: 2,
    amountsByType: [
      { apiType: "2", amountFen: 40 },
      { apiType: "3", amountFen: 1.5 }
    ],
    totalAmountFen: 41.5
  })
  expect(result.rows).toEqual([summary])
  const detailRequests = requests.filter((request) => request.url.includes("queryApiDailyDetail/v0.2"))
  expect(requests).toHaveLength(4)
  expect(detailRequests.map((request) => request.body.pageNum)).toEqual(["0", "1"])
  expect(detailRequests[0].body).toMatchObject({
    companyNo: "C",
    startDate: "20261001",
    endDate: "20261031",
    apiClass: "2",
    pageSize: "500"
  })
  expect(requests.find((request) => request.url.includes("queryApiDailySummary/v0.2"))?.body).toMatchObject({
    companyNo: "C",
    startDate: "20261001",
    endDate: "20261031",
    apiClass: "2",
    pageNum: "0"
  })
  await expect(supplier.apiFees("C", { startDate: "20260101", endDate: "20261031", page: 1 })).rejects.toThrow("180")
  expect(requests).toHaveLength(4)
})

it("计价缺失时保留其他接口类型金额，总计待核对", () => {
  const detail = { companyNo: "C", statisticsDetailDate: "20261001", requestSuccess: 10 }
  const priced = { ...detail, apiClass: "1", apiType: "2" }
  const missing = { ...detail, apiClass: "2", apiType: "3" }
  const result = apiFeePage([{ ...priced, serviceFee: 0 }], 1, [priced, missing])
  expect(result.amountsByType).toEqual([
    { apiType: "2", amountFen: 0 },
    { apiType: "3", amountFen: undefined }
  ])
  expect(result.totalAmountFen).toBeUndefined()
})

it("按有效请求的归属汇总集团和银行，保留待归属金额及查询总额", () => {
  const key = { statisticsDetailDate: "20261001", apiClass: "2", apiType: "3", apiUrl: "/demo" }
  const billed = { ...key, companyNo: "C", requestSuccess: 10 }
  const daily = [{ ...billed, serviceFee: "2.5" }]
  const group = { ...key, owner: "group" as const, requestSuccess: 5 }
  const bank = { ...key, owner: "bank" as const, requestSuccess: 3 }
  expect(apiFeePage(daily, 1, [billed], [group, bank])).toMatchObject({
    amountsByOwner: { group: 12.5, bank: 7.5, unassigned: 5 },
    amountsByClass: [{ apiClass: "2", totalAmountFen: 25, amountsByOwner: { group: 12.5, bank: 7.5, unassigned: 5 } }],
    totalAmountFen: 25
  })
  expect(apiFeePage(daily, 1, [billed], [group, { ...bank, requestSuccess: 6 }])).toMatchObject({
    amountsByOwner: undefined,
    totalAmountFen: 25
  })
})

it("逐接口分类汇总，单类归属异常时仍展示其他分类和各类金额小计", () => {
  const key = { statisticsDetailDate: "20261001", apiType: "3", apiUrl: "/demo" }
  const first = { ...key, apiClass: "1", companyNo: "C", requestSuccess: 5 }
  const second = { ...key, apiClass: "2", companyNo: "C", requestSuccess: 4 }
  const usage = [
    { ...key, apiClass: "1", owner: "group" as const, requestSuccess: 5 },
    { ...key, apiClass: "2", owner: "bank" as const, requestSuccess: 6 }
  ]
  const daily = [
    { ...first, serviceFee: 2 },
    { ...second, serviceFee: 3 }
  ]
  expect(apiFeePage(daily, 1, [first, second], usage)).toMatchObject({
    amountsByClass: [
      { apiClass: "1", totalAmountFen: 10, amountsByOwner: { group: 10, bank: 0, unassigned: 0 } },
      { apiClass: "2", totalAmountFen: 12, amountsByOwner: undefined }
    ],
    amountsByOwner: undefined,
    totalAmountFen: 22
  })
})
