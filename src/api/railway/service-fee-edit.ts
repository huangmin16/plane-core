import type { CheckSnapshot } from "./reconciliation"
import { settlementOwner } from "./settlement-review"

export type ServiceFeeEdit = { revision: string; sequenceNo: string; ticketNo: string; amountFen: number }

export function editServiceFee(snapshot: CheckSnapshot, edit: ServiceFeeEdit): CheckSnapshot {
  if (!edit.revision || snapshot.revision !== edit.revision || !snapshot.complete || snapshot.feedback)
    throw new Error("日账已更新或已提交，请重新查询")
  if (settlementOwner(snapshot, edit.sequenceNo) !== "group") throw new Error("仅集团订单可修改服务费")
  if (!Number.isSafeInteger(edit.amountFen) || edit.amountFen < 0) throw new Error("请输入非负整数分")
  const ticket = snapshot.local.find((row) => row.sequenceNo === edit.sequenceNo && row.ticketNo === edit.ticketNo)
  if (!ticket) throw new Error("找不到待修改的系统车票")
  return {
    ...snapshot,
    markedOrderIds: snapshot.markedOrderIds?.filter((id) => id !== edit.sequenceNo),
    local: snapshot.local.map((row) =>
      row === ticket ? { ...row, fields: { ...row.fields, serviceFee: edit.amountFen } } : row
    )
  }
}
