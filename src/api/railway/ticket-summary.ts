import { monthDates } from "./client"
import { readFen } from "./money"
import { type Row, type TicketLine } from "./reconciliation"
import { settlementOwner } from "./settlement-review"
export const summaryFields = {
  ticketPriceSaleTotal: "售票总额",
  ticketPriceReturnTotal: "退票总额",
  resignOldTicketPriceTotal: "改签原票总额",
  returnCostTotal: "退票手续费",
  resignCostTotal: "改签手续费",
  netTicketPrice: "净票款",
  ticketSaleSum: "售票数",
  ticketReturnSum: "退票数",
  ticketResignSum: "改签票数"
}
export type SummaryDay = {
  date: string
  official?: Row
  officialGroup?: Row
  officialBank?: Row
  group?: Row
  bank?: Row
  complete: boolean
  orderDates?: string[]
}
export function compareSummary(day: SummaryDay) {
  const differences: string[] = []
  const groupDifferences: string[] = []
  const bankDifferences: string[] = []
  let complete = day.complete
  for (const key of Object.keys(summaryFields)) {
    const official = readFen(day.official?.[key])
    const group = readFen(day.group?.[key])
    const bank = readFen(day.bank?.[key])
    if (official === undefined || group === undefined || bank === undefined || !Number.isSafeInteger(group + bank)) {
      complete = false
    } else if (official !== group + bank) {
      differences.push(key)
    }
    for (const [split, local, mismatches] of [
      [day.officialGroup, group, groupDifferences],
      [day.officialBank, bank, bankDifferences]
    ] as const) {
      if (!split) continue
      const value = readFen(split[key])
      if (value === undefined || local === undefined) complete = false
      else if (value !== local) mismatches.push(key)
    }
  }
  return {
    ...day,
    differences,
    groupDifferences,
    bankDifferences,
    status: !complete
      ? "待对账"
      : differences.length || groupDifferences.length || bankDifferences.length
        ? "核对异常"
        : "核对正常"
  }
}

export function aggregateTicketSummary(lines: TicketLine[]): Row {
  const sum = (kind: TicketLine["kind"], field: string) => {
    let total = 0
    for (const line of lines) {
      if (line.kind !== kind) continue
      const value = readFen(line.fields[field])
      if (value === undefined || !Number.isSafeInteger(total + value)) return
      total += value
    }
    return total
  }
  const sale = sum("sale", "ticketPrice")
  const refund = sum("refund", "returnTotal")
  const old = sum("resign", "ticketPrice")
  const change = sum("resign", "resignCost")
  const net =
    sale !== undefined && change !== undefined && refund !== undefined && old !== undefined
      ? readFen(sale + change - refund - old)
      : undefined
  const values = {
    ticketPriceSaleTotal: sale,
    ticketPriceReturnTotal: refund,
    resignOldTicketPriceTotal: old,
    returnCostTotal: sum("refund", "returnCost"),
    resignCostTotal: change,
    netTicketPrice: net,
    ticketSaleSum: lines.filter((line) => line.kind === "sale").length,
    ticketReturnSum: lines.filter((line) => line.kind === "refund").length,
    ticketResignSum: lines.filter((line) => line.kind === "resign").length
  }
  return Object.fromEntries(
    Object.entries(values).flatMap(([key, value]) => (value === undefined ? [] : [[key, value]]))
  )
}
export async function queryTicketSummary(month: string): Promise<SummaryDay[]> {
  monthDates(month)
  const { railwayDemo } = await import("./gateway")
  if (railwayDemo) {
    const { demoSettlementMonth } = await import("./demo")
    return demoSettlementMonth(month).map(({ date, snapshot }) => {
      const group = (line: TicketLine) => settlementOwner(snapshot, line.sequenceNo) === "group"
      const bank = (line: TicketLine) => settlementOwner(snapshot, line.sequenceNo) === "bank"
      return {
        date,
        official: aggregateTicketSummary(snapshot.official),
        officialGroup: aggregateTicketSummary(snapshot.official.filter(group)),
        officialBank: aggregateTicketSummary(snapshot.official.filter(bank)),
        group: aggregateTicketSummary(snapshot.local.filter(group)),
        bank: aggregateTicketSummary(snapshot.local.filter(bank)),
        complete: snapshot.complete,
        orderDates: [date]
      }
    })
  }
  const { request } = await import("@/utils/service")
  const { data } = await request<{ data: SummaryDay[] }>({
    baseURL: import.meta.env.VITE_RAILWAY_API_BASE,
    url: "/railway-reconciliation/ticket-summary",
    method: "get",
    params: { month },
    timeout: 120000
  })
  return data
}
