import {
  compareSnapshot,
  shanghaiDate,
  type CheckSnapshot,
  type SettlementOwner,
  type TicketLine
} from "./reconciliation"

export function settlementOwner(
  snapshot: Pick<CheckSnapshot, "settlementOwners">,
  sequenceNo: string
): SettlementOwner | undefined {
  if (!snapshot.settlementOwners || !Object.prototype.hasOwnProperty.call(snapshot.settlementOwners, sequenceNo)) return
  const owner = snapshot.settlementOwners[sequenceNo]
  if (owner === "group" || owner === "bank") return owner
}

export function hasCompleteSettlementOwners(snapshot: CheckSnapshot) {
  const hasOwner = (line: TicketLine) => settlementOwner(snapshot, line.sequenceNo) !== undefined
  return snapshot.official.every(hasOwner) && snapshot.local.every(hasOwner)
}

export function groupSettlement(snapshot: CheckSnapshot): CheckSnapshot {
  const isGroup = (line: TicketLine) => settlementOwner(snapshot, line.sequenceNo) === "group"
  return {
    ...snapshot,
    complete: snapshot.complete && hasCompleteSettlementOwners(snapshot),
    official: snapshot.official.filter(isGroup),
    local: snapshot.local.filter(isGroup)
  }
}

function ticketNet(line: TicketLine) {
  switch (line.kind) {
    case "sale":
      return Number(line.fields.ticketPrice)
    case "refund":
      return -Number(line.fields.returnTotal)
    case "resign":
      return Number(line.fields.resignCost) - Number(line.fields.ticketPrice)
    default:
      throw new Error("未识别的票款交易类型")
  }
}

type OrderReview = {
  sequenceNo: string
  officialFen?: number
  localFen?: number
  issueCount: number
  marked: boolean
}

export function settlementReview(snapshot: CheckSnapshot) {
  const marked = new Set(snapshot.markedOrderIds)
  const orders = new Map<string, OrderReview>()
  for (const row of compareSnapshot("settlement", snapshot)) {
    const { sequenceNo } = (row.official ?? row.local)!
    const order = orders.get(sequenceNo) ?? { sequenceNo, issueCount: 0, marked: marked.has(sequenceNo) }
    if (row.official) order.officialFen = (order.officialFen ?? 0) + ticketNet(row.official)
    if (row.local) order.localFen = (order.localFen ?? 0) + ticketNet(row.local)
    if (row.code) order.issueCount += 1
    orders.set(sequenceNo, order)
  }
  const rows = [...orders.values()]
  const exceptions = rows.filter((order) => order.issueCount > 0)
  const officialTotal = rows.reduce((sum, row) => sum + (row.officialFen ?? 0), 0)
  const localTotal = rows.reduce((sum, row) => sum + (row.localFen ?? 0), 0)
  const markedCount = exceptions.filter((order) => order.marked).length
  return { rows, exceptions, markedCount, officialTotal, localTotal }
}

export function markSettlementOrder(snapshot: CheckSnapshot, revision: string, sequenceNo: string, marked = true) {
  if (!revision || snapshot.revision !== revision) throw new Error("日账已更新，请重新核对")
  if (!snapshot.complete || snapshot.feedback) throw new Error("当前日账无法标记异常")
  if (!settlementReview(snapshot).exceptions.some((order) => order.sequenceNo === sequenceNo))
    throw new Error("此订单没有自动识别的差异")
  if (settlementOwner(snapshot, sequenceNo) !== "group") throw new Error("仅集团订单可标记异常")
  const ids = new Set(snapshot.markedOrderIds)
  if (marked) ids.add(sequenceNo)
  else ids.delete(sequenceNo)
  return [...ids]
}

export function verifySettlementSubmission(
  snapshot: CheckSnapshot,
  date: string,
  result: "1" | "2",
  canSubmit: boolean
) {
  if (result !== "1" && result !== "2") throw new Error("核对结果无效")
  if (result === "1" && !canSubmit) throw new Error("仅超级管理员可提交整日核对异常")
  if (!snapshot.complete || date >= shanghaiDate()) throw new Error("请选择已完整出账的历史订单日期")
  const { exceptions, markedCount } = settlementReview(snapshot)
  if (result === "1" && (!exceptions.length || markedCount !== exceptions.length))
    throw new Error("请先标记所有自动核对异常订单")
  if (result === "2" && exceptions.length) throw new Error("当日存在异常订单，无法提交核对通过")
}
