import { officialDate } from "./client"
import type { Row } from "./reconciliation"
export const apiClasses: Record<string, string> = { "1": "基础查询类", "2": "订单类", "3": "财务类", "4": "通知类" }
export type ApiFeeQuery = { startDate: string; endDate: string; apiClass?: string; page: number }
export type ApiFeePage = { rows: Row[]; page: number; pageSize: number; totalPages: number }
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
