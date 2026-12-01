import { monthDates, monthDays } from "./client"
import { readFen } from "./money"
import {
  compareSnapshot,
  shanghaiDate,
  type CheckSnapshot,
  type Row,
  type SettlementOwner,
  type TicketLine
} from "./reconciliation"
import { settlementOwner } from "./settlement-review"

const serviceIdentityColumns = {
  companyNo: "企业编号",
  serviceType: "服务类型",
  serviceTypeDetail: "服务类型明细"
}
const settlementColumns = { statisticsDate: "结账日期", statisticsFlag: "12306 结算状态" }

export const serviceFeeSummaryColumns = {
  ...serviceIdentityColumns,
  serviceFee: "服务费单价（分/次）",
  ...settlementColumns
}

export const serviceFeeTicketColumns = {
  ...serviceIdentityColumns,
  trainCode: "车次",
  coachNo: "车厢号",
  seatNo: "席位号",
  seatTypeCode: "席别码",
  hasEncryptedPassenger: "乘车人信息",
  ...settlementColumns
}

function displayFields(row: Row | undefined, columns: Record<string, string>): Row {
  if (!row) return {}
  return Object.fromEntries(Object.keys(columns).flatMap((key) => (row[key] === undefined ? [] : [[key, row[key]]])))
}

type ServiceFeeTicket = {
  ticketNo: string
  orderDate?: string | number
  official?: number
  local?: number
  abnormal: boolean
  fields: Row
}

export type ServiceFeeRow = {
  date: string
  sequenceNo: string
  owner?: SettlementOwner
  tickets: ServiceFeeTicket[]
  abnormal: boolean
  submitted: boolean
  complete: boolean
}

export function reviewServiceFeeOrders(date: string, snapshot: CheckSnapshot) {
  const orders = new Map<string, ServiceFeeRow>()
  for (const difference of compareSnapshot("service-fees", snapshot)) {
    const source = (difference.official ?? difference.local)!
    const { sequenceNo } = source
    const row = orders.get(sequenceNo) ?? {
      date,
      sequenceNo,
      owner: settlementOwner(snapshot, sequenceNo),
      tickets: [],
      abnormal: false,
      submitted: Boolean(snapshot.feedback),
      complete: snapshot.complete
    }
    const fields = displayFields(source.fields, serviceFeeTicketColumns)
    if (!difference.official) delete fields.statisticsFlag
    row.tickets.push({
      ticketNo: source.ticketNo,
      orderDate: source.fields.statisticsDetailDate,
      official: readFen(difference.official?.fields.serviceFee),
      local: readFen(difference.local?.fields.serviceFee),
      abnormal: Boolean(difference.code),
      fields
    })
    row.abnormal ||= Boolean(difference.code)
    orders.set(sequenceNo, row)
  }
  return [...orders.values()]
}

export type ServiceFeeDetailRow = Omit<ServiceFeeRow, "tickets"> & ServiceFeeTicket

export function summarizeServiceFeeDay(
  date: string,
  local: { rows: TicketLine[]; complete: boolean; settlementOwners?: CheckSnapshot["settlementOwners"] },
  official?: Row
) {
  const sources = {
    group: { amount: 0, count: 0 },
    bank: { amount: 0, count: 0 },
    official: { amount: readFen(official?.serviceFeeTotal), count: readFen(official?.serviceNumTotal) }
  }
  let localComplete = local.complete
  const seen = new Set<string>()
  for (const ticket of local.rows) {
    const owner = settlementOwner(local, ticket.sequenceNo)
    const fee = readFen(ticket.fields.serviceFee)
    const key = JSON.stringify([ticket.sequenceNo, ticket.ticketNo])
    if (!owner || fee === undefined || !ticket.ticketNo?.trim() || seen.has(key)) {
      localComplete = false
    } else {
      seen.add(key)
      sources[owner].amount += fee
      sources[owner].count++
    }
  }
  const amountMismatch = sources.official.amount !== sources.group.amount + sources.bank.amount
  const countMismatch = sources.official.count !== sources.group.count + sources.bank.count
  const status =
    !localComplete || sources.official.amount === undefined || sources.official.count === undefined
      ? "待对账"
      : amountMismatch || countMismatch
        ? "核对异常"
        : "核对正常"
  return {
    date,
    sources,
    officialFields: displayFields(official, serviceFeeSummaryColumns),
    localComplete,
    amountMismatch,
    countMismatch,
    status
  }
}

export type ServiceFeeSummaryDay = ReturnType<typeof summarizeServiceFeeDay>

export async function queryServiceFeeSummary(month: string): Promise<ServiceFeeSummaryDay[]> {
  monthDates(month)
  const { railwayDemo } = await import("./gateway")
  if (railwayDemo) {
    const { demoDay } = await import("./demo")
    return monthDays(month, shanghaiDate(new Date(Date.now() - 86400000)))
      .reverse()
      .map((date) => {
        const { official: tickets, local, complete, settlementOwners } = demoDay(date)["service-fees"]
        return summarizeServiceFeeDay(
          date,
          { rows: local, complete, settlementOwners },
          {
            ...tickets[0]?.fields,
            serviceFeeTotal: tickets.reduce((sum, ticket) => sum + Number(ticket.fields.serviceFee), 0),
            serviceNumTotal: tickets.length
          }
        )
      })
  }
  const { request } = await import("@/utils/service")
  const { data } = await request<{ data: ServiceFeeSummaryDay[] }>({
    baseURL: import.meta.env.VITE_RAILWAY_API_BASE,
    url: "/railway-reconciliation/service-fee-summary",
    method: "get",
    params: { month },
    timeout: 60000
  })
  return data
}
