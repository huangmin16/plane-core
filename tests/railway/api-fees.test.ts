import { expect, it } from "vitest"
import { createOfficialClient, type OfficialRequest } from "../../src/api/railway/client"
import { createRailwaySupplier } from "../../src/api/railway/supplier"

it("API 服务费只请求指定页，向官方传递零基页码及搜索条件", async () => {
  const requests: OfficialRequest[] = []
  const supplier = createRailwaySupplier(
    createOfficialClient(async (request) => {
      requests.push(request)
      return {
        status: true,
        data: { pageNum: "1", totalPage: "3", content: [{ apiClass: "2", apiUrl: "/demo", apiType: "3" }] }
      }
    })
  )
  await expect(
    supplier.apiFees("C", { startDate: "20261001", endDate: "20261031", apiClass: "2", page: 2 })
  ).resolves.toMatchObject({
    page: 2,
    pageSize: 10,
    totalPages: 3,
    rows: [{ apiClass: "2", apiUrl: "/demo", apiType: "3" }]
  })
  expect(requests[0].url).toContain("queryApiDailyDetail/v0.2")
  expect(requests).toHaveLength(1)
  expect(requests[0].body).toMatchObject({
    companyNo: "C",
    startDate: "20261001",
    endDate: "20261031",
    apiClass: "2",
    pageNum: "1",
    pageSize: "10"
  })
  await expect(supplier.apiFees("C", { startDate: "20260101", endDate: "20261031", page: 1 })).rejects.toThrow("180")
  expect(requests).toHaveLength(1)
})
