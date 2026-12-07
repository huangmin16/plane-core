import { shanghaiDate, type CheckSnapshot, type SettlementOwner, type TicketLine } from "./reconciliation"
import { officialDate } from "./client"
import { settlementOwner } from "./settlement-review"

export type OrderOwner = SettlementOwner | "other"

export function previousOrderMonth(today = shanghaiDate()) {
  return shanghaiDate(new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(4, 6)) - 2, 15))).slice(0, 6)
}

export type OrderOwnerEdit = {
  month: string
  orderDate: string
  sequenceNo: string
  owner: SettlementOwner
}

export function validateOrderOwnerEdit(edit: OrderOwnerEdit) {
  if (edit.month !== previousOrderMonth()) throw new Error("仅上个月账期可修改归属方")
  officialDate(edit.orderDate)
  if (!edit.sequenceNo.trim() || (edit.owner !== "group" && edit.owner !== "bank"))
    throw new Error("请选择有效的订单和归属方")
}

export type ManagedOrderTicket = TicketLine & {
  settlementDate: string
  orderDate: string
  owner: OrderOwner
}

export function managedOrderTicket(
  line: TicketLine,
  settlementDate: string,
  orderDate: string,
  local: Pick<CheckSnapshot, "settlementOwners">
): ManagedOrderTicket {
  return { ...line, settlementDate, orderDate, owner: settlementOwner(local, line.sequenceNo) ?? "other" }
}
