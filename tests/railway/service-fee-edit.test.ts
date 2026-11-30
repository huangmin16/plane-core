import { expect, it } from "vitest"
import { editServiceFee } from "../../src/api/railway/service-fee-edit"
import type { CheckSnapshot } from "../../src/api/railway/reconciliation"

it("修改指定车票服务费并清除对应订单标记，拒绝旧版本及已提交日账", () => {
  const snapshot: CheckSnapshot = {
    revision: "r1",
    complete: true,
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
})
