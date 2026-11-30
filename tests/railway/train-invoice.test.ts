import { expect, it } from "vitest"
import { createOfficialClient, type OfficialRequest } from "../../src/api/railway/client"
import { createTrainInvoiceService } from "../../src/api/railway/train-invoice"
it("发票查询及申请使用文档字段，换开原因固定空串且不传开票类型", async () => {
  const requests: OfficialRequest[] = []
  const service = createTrainInvoiceService(
    createOfficialClient(async (request) => {
      requests.push(request)
      return { status: true, data: [] }
    }),
    async () => ({ companyNo: "C", operatorIdNo: "encrypted-id", operatorIdType: "1", operatorName: "encrypted-name" })
  )
  const query = { sequenceNo: "O", ticketNo: "123456789012345678901", fileType: "1", voucherType: "5" } as const
  await service.query(query)
  expect(requests[0].url).toContain("invoice/queryInvoice/v0.1")
  expect(requests[0].body).toMatchObject({ ...query, companyNo: "C" })
  await service.action({ ...query, action: "change", invoiceNo: "INV" })
  expect(requests[1].body.invoiceOrders).toEqual([
    { sequenceNo: "O", ticketNo: query.ticketNo, fileType: "1", invoiceNo: "INV", changeReason: "" }
  ])
  await expect(service.action({ ...query, action: "change" })).rejects.toThrow("原电子发票号")
  await expect(service.query({ ...query, ticketNo: "invalid" })).rejects.toThrow("21位")
  expect(requests).toHaveLength(2)
})
