import { monthDates } from "./client"
import { readFen } from "./money"
import { type Row } from "./reconciliation"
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
  group?: Row
  bank?: Row
  complete: boolean
  orderDates?: string[]
}
export function compareSummary(day: SummaryDay) {
  const differences: string[] = []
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
  }
  return { ...day, differences, status: !complete ? "待对账" : differences.length ? "核对异常" : "核对正常" }
}
export async function queryTicketSummary(month: string): Promise<SummaryDay[]> {
  monthDates(month)
  const { railwayDemo } = await import("./gateway")
  if (railwayDemo) {
    const { demoSettlementMonth, demoSettlementOwner } = await import("./demo")
    const aggregate = (lines: import("./reconciliation").TicketLine[]): Row => {
      const sum = (kind: string, field: string) =>
        lines.filter((line) => line.kind === kind).reduce((total, line) => total + Number(line.fields[field] ?? 0), 0)
      const sale = sum("sale", "ticketPrice"),
        refund = sum("refund", "returnTotal"),
        old = sum("resign", "ticketPrice"),
        change = sum("resign", "resignCost")
      return {
        ticketPriceSaleTotal: sale,
        ticketPriceReturnTotal: refund,
        resignOldTicketPriceTotal: old,
        returnCostTotal: sum("refund", "returnCost"),
        resignCostTotal: change,
        netTicketPrice: sale + change - refund - old,
        ticketSaleSum: lines.filter((line) => line.kind === "sale").length,
        ticketReturnSum: lines.filter((line) => line.kind === "refund").length,
        ticketResignSum: lines.filter((line) => line.kind === "resign").length
      }
    }
    return demoSettlementMonth(month).map(({ date, snapshot }) => {
      const isBank = (line: import("./reconciliation").TicketLine) => demoSettlementOwner(line.sequenceNo) === "bank"
      return {
        date,
        official: aggregate(snapshot.official),
        group: aggregate(snapshot.local.filter((line) => !isBank(line))),
        bank: aggregate(snapshot.local.filter(isBank)),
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
    timeout: 60000
  })
  return data
}
