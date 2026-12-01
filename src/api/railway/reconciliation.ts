export const railwayPages = {
  prepayment: { title: "账户总览", date: "日期" },
  settlement: { title: "12306票款对账", date: "账期" },
  "service-fees": { title: "12306服务费对账", date: "账期" },
  "daily-fees": { title: "12306API 服务费查询", date: "调用日期" },
  invoices: { title: "火车发票核对", date: "发票业务日期" },
  orders: { title: "火车订单核对", date: "订单日期" }
} as const

export type RailwayPage = keyof typeof railwayPages
export type CheckPage = "settlement" | "orders" | "service-fees"
export type DayFilter = { companyNo: string; date: string }
export type Row = Record<string, string | number>
export type TicketKind = "sale" | "refund" | "resign"
export type SettlementOwner = "group" | "bank"
export type TicketLine = { sequenceNo: string; ticketNo: string; kind?: TicketKind; fields: Row }
export type CheckSnapshot = {
  revision: string
  complete: boolean
  official: TicketLine[]
  local: TicketLine[]
  markedOrderIds?: string[]
  settlementOwners?: Record<string, SettlementOwner>
  canSubmitExceptions?: boolean
  feedback?: { result: "1" | "2"; message: string }
}
export type InvoiceFields = { invoiceNo: string; title: string; taxId: string; amountFen: number }
export type InvoiceRecord = {
  id: string
  owner: "bank" | "subsidiary"
  ownerName: string
  issued?: InvoiceFields
  stored?: InvoiceFields
  status: "pending" | "unissued" | "issued" | "failed"
  handling?: string
}
export type InvoiceDay = {
  invoices: InvoiceRecord[]
  sync: { nextRunAt?: string; lastRunAt?: string; error?: string }
}
export type FeeMonthData = {
  serviceDay: Row[]
  serviceTotal: Row[]
  apiTotal: Row[]
  service: TicketLine[]
  api: Row[]
}

export type DailyAccountCosts = { ticketFen?: number; serviceFen?: number; apiFen?: number }

export type AccountMonthData = {
  monthlyFunds?: { openingBalanceFen: number; rechargedFen: number }
  balance: Row
  totalDepositedFen?: number
  dailyCosts: (DailyAccountCosts & {
    date: string
    ticketStatisticsFlags?: string[]
    serviceStatisticsFlags?: string[]
    orderCount?: number
    resignOldTicketFen?: number
    ticketSaleCount?: number
    ticketReturnCount?: number
    ticketResignCount?: number
    bookingFen?: number
    refundFen?: number
    refundFeeFen?: number
    changeFeeFen?: number
    accountCash?: string | number
  })[]
  ledger: Row[]
}

export type DayData = {
  prepayment: {
    balance: Row
    totalDepositedFen?: number
    orderCount?: number
    dailyCosts?: DailyAccountCosts
    ledger: Row[]
  }
  settlement: CheckSnapshot
  "daily-fees": { service: TicketLine[]; api: Row[] }
  invoices: InvoiceDay
  orders: CheckSnapshot
  "service-fees": CheckSnapshot
}

export const invoiceFields = {
  invoiceNo: "发票号码",
  title: "发票抬头",
  taxId: "纳税人识别号",
  amountFen: "价税合计（分）"
} satisfies Record<keyof InvoiceFields, string>

export function invoiceDifferences(record: InvoiceRecord) {
  if (!record.issued) return []
  const keys = Object.keys(invoiceFields) as (keyof InvoiceFields)[]
  return keys.filter((key) => record.issued?.[key] !== record.stored?.[key])
}

export type Difference = {
  official?: TicketLine
  local?: TicketLine
  fields: string[]
  code?: "1" | "2" | "3" | "4"
}

export const differenceLabels = {
  "1": "本地缺失",
  "2": "12306 缺失",
  "3": "金额异常",
  "4": "字段不一致"
}

const compareFields: Record<CheckPage, Record<string, string[]>> = {
  settlement: {
    sale: ["ticketPrice"],
    refund: ["ticketPrice", "returnTotal", "returnCost"],
    resign: ["ticketPrice", "resignTicketNo", "resignTicketPrice", "resignTotal", "resignCost", "actualPayment"]
  },
  orders: { order: ["ticketStatus", "trainCode", "fromStation", "toStation", "departureDate", "ticketPrice"] },
  "service-fees": { service: ["serviceFee"] }
}
const amountFields = new Set([
  "ticketPrice",
  "returnTotal",
  "returnCost",
  "resignTicketPrice",
  "resignTotal",
  "resignCost",
  "actualPayment",
  "ticketPriceDiff",
  "resignFee",
  "serviceFee"
])

export function compareSnapshot(page: CheckPage, snapshot: CheckSnapshot) {
  const index = (rows: TicketLine[]) => {
    const result = new Map<string, TicketLine>()
    for (const row of rows) {
      const key = JSON.stringify([row.sequenceNo, row.ticketNo, page === "settlement" ? row.kind : undefined])
      const fields =
        compareFields[page][row.kind && page === "settlement" ? row.kind : page === "orders" ? "order" : "service"]
      if (!row.sequenceNo?.trim() || !row.ticketNo?.trim() || !fields || result.has(key))
        throw new Error("核对记录缺少标识、类型不明或存在重复票号")
      for (const field of fields) {
        const value = String(row.fields[field] ?? "").trim()
        if (!value || (amountFields.has(field) && (!/^-?\d+$/.test(value) || !Number.isSafeInteger(Number(value)))))
          throw new Error(`票号 ${row.ticketNo} 的核对字段 ${field} 缺失或无效`)
      }
      result.set(key, row)
    }
    return result
  }
  const official = index(snapshot.official)
  const local = index(snapshot.local)
  const rows: Difference[] = []
  for (const key of new Set([...official.keys(), ...local.keys()])) {
    const remote = official.get(key)
    const stored = local.get(key)
    const line = remote ?? stored!
    const fields = [
      ...compareFields[page][page === "settlement" ? line.kind! : page === "orders" ? "order" : "service"]
    ]
    if (page === "settlement" && line.kind === "resign") {
      for (const field of ["ticketPriceDiff", "resignFee"]) {
        if (remote?.fields[field] !== undefined || stored?.fields[field] !== undefined) fields.push(field)
      }
    }
    const different =
      remote && stored
        ? fields.filter((field) =>
            amountFields.has(field)
              ? Number(remote.fields[field]) !== Number(stored.fields[field])
              : String(remote.fields[field]).trim() !== String(stored.fields[field]).trim()
          )
        : fields
    const code = !stored
      ? "1"
      : !remote
        ? "2"
        : !different.length
          ? undefined
          : different.every((field) => amountFields.has(field))
            ? "3"
            : "4"
    rows.push({ official: remote, local: stored, fields: different, code })
  }
  return rows
}

export function shanghaiDate(date = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  })
    .format(date)
    .replace(/-/g, "")
}

export function feedbackPayload(page: "settlement" | "service-fees", filter: DayFilter, snapshot: CheckSnapshot) {
  if (!snapshot.revision || !snapshot.complete) throw new Error("双方日账尚未完整，暂无法提交")
  if (filter.date >= shanghaiDate()) throw new Error("请选择已出账的历史订单日期")
  const rows = compareSnapshot(page, snapshot)
  if (!rows.length) throw new Error("当日无核对明细")
  const exceptions = rows
    .filter((row) => row.code)
    .map((row) => {
      const line = row.official ?? row.local!
      return { sequenceNo: line.sequenceNo, ticketNo: line.ticketNo, exceptionType: row.code!, kind: line.kind }
    })
  const base = { companyNo: filter.companyNo, serviceType: "03", statisticsFlag: exceptions.length ? "1" : "2" }
  const ticketTypes = { sale: "1", refund: "2", resign: "3" }
  return page === "settlement"
    ? {
        ...base,
        ticketDetailDate: filter.date,
        exceptionTicketMessages: exceptions.map(({ kind, ...item }) => ({ ...item, ticketType: ticketTypes[kind!] }))
      }
    : {
        ...base,
        serviceTypeDetail: "1",
        statisticsDetailDate: filter.date,
        exceptionServiceFeeMessages: exceptions.map(({ sequenceNo, ticketNo, exceptionType }) => ({
          sequenceNo,
          ticketNo,
          exceptionType
        }))
      }
}
