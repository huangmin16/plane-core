import { monthDates, officialDate } from "./client"
import {
  differenceLabels,
  compareSnapshot,
  type CheckSnapshot,
  type SettlementOwner,
  type TicketKind,
  type TicketLine
} from "./reconciliation"
import {
  groupSettlement,
  hasCompleteSettlementOwners,
  settlementOwner,
  settlementReview,
  verifySettlementSubmission
} from "./settlement-review"

export const settlementOwnerLabels = { group: "集团", bank: "银行" }

export type SettlementMonthQuery = {
  month: string
  kind: TicketKind | "all"
  page: number
  refresh?: boolean
  status?: "normal" | "failed"
  startDate?: string
  endDate?: string
  owner?: SettlementOwner
}

export type SettlementDayRef = { date: string; revision: string }
export type SettlementDatedSnapshot = { date: string; snapshot: CheckSnapshot }

export const settlementAmounts: Record<TicketKind, Record<string, string>> = {
  sale: { ticketPrice: "票价" },
  resign: {
    ticketPrice: "原票票价",
    resignTicketPrice: "改签票价",
    resignTotal: "退款总额",
    resignCost: "改签手续费",
    ticketPriceDiff: "差价",
    actualPayment: "实收实付",
    resignFee: "改签费"
  },
  refund: { ticketPrice: "原票票价", returnTotal: "退款总额", returnCost: "退票手续费" }
}

export function validateSettlementMonth(query: SettlementMonthQuery) {
  monthDates(query.month)
  if (query.owner !== undefined && query.owner !== "group" && query.owner !== "bank")
    throw new Error("请选择有效的归属方")
  if (query.status !== undefined && query.status !== "normal" && query.status !== "failed")
    throw new Error("请选择有效的对账状态")
  if (query.startDate !== undefined) officialDate(query.startDate)
  if (query.endDate !== undefined) officialDate(query.endDate)
  if (query.startDate && query.endDate && query.startDate > query.endDate)
    throw new Error("订单结束日期不能早于开始日期")
  if (query.kind !== "all" && !Object.prototype.hasOwnProperty.call(settlementAmounts, query.kind))
    throw new Error("请选择有效的票款类型")
  if (!Number.isSafeInteger(query.page) || query.page < 1) throw new Error("页码无效")
}

export function settlementMonthRevision(days: SettlementDayRef[]) {
  return JSON.stringify(days.map(({ date, revision }) => [date, revision]))
}

function amountTotals(lines: TicketLine[]) {
  if (!lines.length) return
  const sums: Record<string, number> = {}
  for (const key of [...Object.keys(settlementAmounts[lines[0].kind!]), "serviceFee"]) {
    const values = lines.map((line) => line.fields[key])
    if (values.every((value) => value !== undefined && /^-?\d+$/.test(String(value)))) {
      const sum = values.reduce<number>((total, value) => total + Number(value), 0)
      if (Number.isSafeInteger(sum)) sums[key] = sum
    }
  }
  return sums
}

export function settlementMonthPage(days: SettlementDatedSnapshot[], query: SettlementMonthQuery, canSubmit: boolean) {
  validateSettlementMonth(query)
  const totals = { official: 0, local: 0 }
  let exceptions = 0
  let marked = 0
  let pendingDays = 0
  let submittedDays = 0
  const rows = days.flatMap(({ date, snapshot }) => {
    const review = settlementReview(snapshot)
    const scope = query.owner
      ? review.rows.filter((row) => settlementOwner(snapshot, row.sequenceNo) === query.owner)
      : review.rows
    totals.official += scope.reduce((sum, row) => sum + (row.officialFen ?? 0), 0)
    totals.local += scope.reduce((sum, row) => sum + (row.localFen ?? 0), 0)
    const groupIssues = review.exceptions.filter((row) => settlementOwner(snapshot, row.sequenceNo) === "group")
    exceptions += groupIssues.length
    marked += groupIssues.filter((row) => row.marked).length
    if (groupIssues.length) {
      if (snapshot.feedback?.result === "1") submittedDays++
      else pendingDays++
    }
    const orderIssues = new Map(review.rows.map((row) => [row.sequenceNo, row]))
    const orders = new Map<string, { official: TicketLine[]; local: TicketLine[]; reasons: Set<string> }>()
    for (const row of compareSnapshot("settlement", snapshot)) {
      const line = (row.official ?? row.local)!
      if (query.kind !== "all" && line.kind !== query.kind) continue
      const key = JSON.stringify([line.sequenceNo, line.kind])
      const order = orders.get(key) ?? { official: [], local: [], reasons: new Set() }
      if (row.official) order.official.push(row.official)
      if (row.local) order.local.push(row.local)
      if (row.code) order.reasons.add(differenceLabels[row.code])
      orders.set(key, order)
    }
    return [...orders.values()].map((order) => {
      const { sequenceNo, kind } = order.official[0] ?? order.local[0]
      const status = orderIssues.get(sequenceNo)!
      const owner = settlementOwner(snapshot, sequenceNo)
      return {
        date,
        sequenceNo,
        owner,
        kind: kind!,
        localTickets: owner === "group" && snapshot.complete && !snapshot.feedback ? order.local : [],
        revision: snapshot.revision,
        official: amountTotals(order.official),
        local: amountTotals(order.local),
        reasons: [...order.reasons],
        abnormal: status.issueCount > 0,
        marked: status.marked,
        markable: owner === "group" && status.issueCount > 0 && snapshot.complete && !snapshot.feedback
      }
    })
  })
  const filteredRows = rows.filter(
    (row) =>
      (!query.owner || row.owner === query.owner) &&
      (!query.status || row.abnormal === (query.status === "failed")) &&
      (!query.startDate || row.date >= query.startDate) &&
      (!query.endDate || row.date <= query.endDate)
  )
  const pageSize = 10
  return {
    month: query.month,
    kind: query.kind,
    revision: settlementMonthRevision(days.map(({ date, snapshot }) => ({ date, revision: snapshot.revision }))),
    rows: filteredRows.slice((query.page - 1) * pageSize, query.page * pageSize),
    total: filteredRows.length,
    pageSize,
    totals,
    exceptions,
    marked,
    pendingDays,
    submittedDays,
    complete:
      days.length > 0 && days.every(({ snapshot }) => snapshot.complete && hasCompleteSettlementOwners(snapshot)),
    canSubmitExceptions: canSubmit
  }
}
export type SettlementMonthPage = ReturnType<typeof settlementMonthPage>

export function checkMonthSubmission(days: SettlementDatedSnapshot[], revision: string, canSubmit: boolean) {
  if (!canSubmit) throw new Error("仅超级管理员可提交整批核对异常")
  if (revision !== settlementMonthRevision(days.map(({ date, snapshot }) => ({ date, revision: snapshot.revision }))))
    throw new Error("账期数据已更新，请重新查询")
  if (!days.length || days.some(({ snapshot }) => !snapshot.complete || !hasCompleteSettlementOwners(snapshot)))
    throw new Error("账期日账或订单归属尚未完整")
  const pending = days
    .map(({ date, snapshot }) => ({ date, snapshot: groupSettlement(snapshot) }))
    .filter(({ snapshot }) => !snapshot.feedback && settlementReview(snapshot).exceptions.length)
  if (!pending.length) throw new Error("没有待提交的核对异常")
  for (const { date, snapshot } of pending) verifySettlementSubmission(snapshot, date, "1", canSubmit)
  return pending
}

export type SettlementEdit = {
  revision: string
  sequenceNo: string
  ticketNo: string
  kind: TicketKind
  field: string
  amountFen: number
}

export function editSettlementAmount(snapshot: CheckSnapshot, edit: SettlementEdit) {
  if (!edit.revision || snapshot.revision !== edit.revision || !snapshot.complete || snapshot.feedback)
    throw new Error("日账已更新或已提交，请重新查询")
  if (settlementOwner(snapshot, edit.sequenceNo) !== "group") throw new Error("仅集团订单可修改金额")
  if (
    !Object.prototype.hasOwnProperty.call(settlementAmounts[edit.kind] ?? {}, edit.field) ||
    !Number.isSafeInteger(edit.amountFen)
  )
    throw new Error("请选择有效的金额字段并填写整数分")
  const ticket = snapshot.local.find(
    (line) => line.sequenceNo === edit.sequenceNo && line.ticketNo === edit.ticketNo && line.kind === edit.kind
  )
  if (!ticket) throw new Error("找不到待修改的系统车票")
  return {
    ...snapshot,
    markedOrderIds: snapshot.markedOrderIds?.filter((id) => id !== edit.sequenceNo),
    local: snapshot.local.map((line) =>
      line === ticket ? { ...line, fields: { ...line.fields, [edit.field]: edit.amountFen } } : line
    )
  }
}
