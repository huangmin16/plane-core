import { officialDate } from "./client"
import { readFen } from "./money"
import type { Row } from "./reconciliation"
import type { LocalApiUsage } from "./traffic-fees"
export const apiClasses: Record<string, string> = { "1": "基础查询类", "2": "订单类", "3": "财务类", "4": "通知类" }
export type ApiFeeQuery = { startDate: string; endDate: string; apiClass?: string; page: number }
type OwnerAmounts = { group: number; bank: number; unassigned: number }
type ApiClassAmounts = { apiClass: string; totalAmountFen?: number; amountsByOwner?: OwnerAmounts }
export type ApiFeePage = {
  rows: Row[]
  page: number
  pageSize: number
  totalPages: number
  totalAmountFen?: number
  amountsByType?: { apiType: string; amountFen?: number }[]
  amountsByOwner?: OwnerAmounts
  amountsByClass?: ApiClassAmounts[]
}

type AttributedUsage = Pick<
  LocalApiUsage,
  "statisticsDetailDate" | "apiClass" | "apiType" | "apiUrl" | "requestSuccess" | "owner"
>

const usageKey = (row: Row) =>
  JSON.stringify([row.statisticsDetailDate, String(row.apiClass ?? ""), String(row.apiType ?? ""), row.apiUrl])

type Bill = { remaining: number; price: number }

function sumByOwner(billed: Map<string, Bill>, localUsage: AttributedUsage[]): OwnerAmounts | undefined {
  const totals = { group: 0, bank: 0, unassigned: 0 }
  for (const { owner, requestSuccess, ...fields } of localUsage) {
    if (!Number.isSafeInteger(requestSuccess) || requestSuccess < 0) return
    if (requestSuccess === 0) continue
    const bill = billed.get(usageKey(fields))
    if (!bill || requestSuccess > bill.remaining) return
    bill.remaining -= requestSuccess
    totals[owner === "group" || owner === "bank" ? owner : "unassigned"] += requestSuccess * bill.price
  }
  for (const { remaining, price } of billed.values()) totals.unassigned += remaining * price
  return totals
}

export function apiFeePage(
  dailyFees: Row[],
  page: number,
  details: Row[] | undefined,
  localUsage?: AttributedUsage[]
): ApiFeePage {
  const pageSize = 10
  const sortedDailyFees = [...dailyFees].sort((left, right) =>
    String(left.statisticsDate ?? "").localeCompare(String(right.statisticsDate ?? ""))
  )
  const result = {
    rows: sortedDailyFees.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageSize,
    totalPages: Math.ceil(dailyFees.length / pageSize)
  }
  const classKey = (row: Row) => String(row.apiClass ?? "")
  const classes = new Set(dailyFees.map(classKey))
  if (!details) return { ...result, amountsByClass: [...classes].sort().map((apiClass) => ({ apiClass })) }

  const billingKey = (row: Row) =>
    JSON.stringify([String(row.companyNo ?? ""), String(row.statisticsDetailDate ?? ""), String(row.apiClass ?? "")])
  const prices = new Map<string, number | undefined>()
  const amount = (count: unknown, price: number | undefined) => {
    const requests = readFen(count)
    if (requests === undefined || requests < 0 || price === undefined) return
    const fee = requests * price
    if (fee <= Number.MAX_SAFE_INTEGER) return fee
  }

  for (const row of dailyFees) {
    const key = billingKey(row)
    const raw = row.serviceFee
    const price = Number(raw)
    if (prices.has(key) || raw === undefined || String(raw).trim() === "" || !Number.isFinite(price) || price < 0) {
      prices.set(key, undefined)
      continue
    }
    prices.set(key, price)
  }
  const amounts = new Map<string, number | undefined>()
  const classAmounts = new Map<string, number | undefined>()
  const billsByClass = new Map<string, Map<string, Bill>>()
  const inconsistent = new Set<string>()
  for (const row of details) {
    const unitPriceFen = prices.get(billingKey(row))
    const amountFen = amount(row.requestSuccess, unitPriceFen)
    const apiType = String(row.apiType ?? "")
    const subtotal = amounts.has(apiType) ? amounts.get(apiType) : 0
    amounts.set(apiType, subtotal === undefined || amountFen === undefined ? undefined : subtotal + amountFen)
    const apiClass = classKey(row)
    classes.add(apiClass)
    const classSubtotal = classAmounts.has(apiClass) ? classAmounts.get(apiClass) : 0
    classAmounts.set(
      apiClass,
      classSubtotal === undefined || amountFen === undefined ? undefined : classSubtotal + amountFen
    )
    if (localUsage && amountFen !== undefined && unitPriceFen !== undefined) {
      const billed = billsByClass.get(apiClass) ?? new Map<string, Bill>()
      billsByClass.set(apiClass, billed)
      const key = usageKey(row)
      const bill = billed.get(key)
      const remaining = Number(row.requestSuccess) + (bill?.remaining ?? 0)
      if ((bill && bill.price !== unitPriceFen) || !Number.isSafeInteger(remaining)) inconsistent.add(apiClass)
      else billed.set(key, { remaining, price: unitPriceFen })
    }
  }
  const amountsByType = [...amounts]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([apiType, amountFen]) => ({ apiType, amountFen }))
  const amountsByClass = [...classes].sort().map((apiClass): ApiClassAmounts => {
    const totalAmountFen = classAmounts.has(apiClass)
      ? classAmounts.get(apiClass)
      : dailyFees.some((row) => classKey(row) === apiClass && readFen(row.requestSuccess) !== 0)
        ? undefined
        : 0
    const amountsByOwner =
      totalAmountFen !== undefined && localUsage && !inconsistent.has(apiClass)
        ? sumByOwner(
            billsByClass.get(apiClass) ?? new Map(),
            localUsage.filter((row) => row.apiClass === apiClass)
          )
        : undefined
    return { apiClass, totalAmountFen, amountsByOwner }
  })
  const totalAmountFen = amountsByClass.reduce<number | undefined>(
    (sum, item) => (sum === undefined || item.totalAmountFen === undefined ? undefined : sum + item.totalAmountFen),
    0
  )
  const amountsByOwner =
    localUsage && localUsage.every((row) => classes.has(row.apiClass) || row.requestSuccess === 0)
      ? amountsByClass.reduce<OwnerAmounts | undefined>(
          (sum, item) => {
            const owner = item.amountsByOwner
            if (!sum || !owner) return
            return {
              group: sum.group + owner.group,
              bank: sum.bank + owner.bank,
              unassigned: sum.unassigned + owner.unassigned
            }
          },
          { group: 0, bank: 0, unassigned: 0 }
        )
      : undefined
  return { ...result, amountsByType, amountsByClass, totalAmountFen, amountsByOwner }
}
export function validateApiFeeQuery(query: ApiFeeQuery) {
  officialDate(query.startDate)
  officialDate(query.endDate)
  const start = Date.parse(
    `${query.startDate.slice(0, 4)}-${query.startDate.slice(4, 6)}-${query.startDate.slice(6)}T00:00:00Z`
  )
  const end = Date.parse(
    `${query.endDate.slice(0, 4)}-${query.endDate.slice(4, 6)}-${query.endDate.slice(6)}T00:00:00Z`
  )
  if (end < start || (end - start) / 86400000 >= 180) throw new Error("请选择不超过180天的日期范围")
  if (!Number.isSafeInteger(query.page) || query.page < 1) throw new Error("页码无效")
  if (query.apiClass && !Object.prototype.hasOwnProperty.call(apiClasses, query.apiClass))
    throw new Error("接口分类无效")
}

export const apiTypes: Record<string, string> = {
  "1": "接入类",
  "2": "查询类",
  "3": "交易类",
  "4": "员工和成本中心类",
  "5": "财务对账类",
  "6": "通知类",
  "7": "电子发票类",
  "8": "候补类"
}
