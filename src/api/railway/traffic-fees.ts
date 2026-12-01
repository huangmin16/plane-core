import { apiClasses, apiTypes, validateApiFeeQuery } from "./api-fees"
import { officialDate } from "./client"
import { readFen } from "./money"
import type { Row, SettlementOwner } from "./reconciliation"
import { postalSettlementParties } from "./settlement-parties"

export type TrafficFeeQuery = { startDate: string; endDate: string }
export type LocalApiUsage = {
  id?: string
  revision?: string
  statisticsDetailDate: string
  apiClass: string
  apiType: string
  apiUrl: string
  subcompanyNo: string
  subcompanyName: string
  owner?: SettlementOwner
  requestSuccess: number
}
export type TrafficFeeEdit = {
  date: string
  id: string
  revision: string
  settlementParty: string
  requestSuccess: number
  fromUnassigned?: boolean
}
export type TrafficFeeParty = Pick<LocalApiUsage, "subcompanyNo" | "subcompanyName" | "owner">
export type TrafficFeeEditRecord = Pick<
  TrafficFeeEdit,
  "date" | "id" | "revision" | "requestSuccess" | "fromUnassigned"
> & {
  apiClass: string
  apiType: string
  apiUrl: string
  maxRequestSuccess: number
}
export type TrafficFeeRow = {
  subcompanyNo: string | null
  subcompanyName: string
  apiType: string
  requestSuccess: number
  share: number
  feeFen: number | null
  editableRecords?: TrafficFeeEditRecord[]
}

export function validateTrafficFeeQuery(query: TrafficFeeQuery) {
  validateApiFeeQuery({ ...query, page: 1 })
}

export function validateTrafficFeeEdit(edit: TrafficFeeEdit) {
  officialDate(edit.date)
  if (typeof edit.id !== "string" || !edit.id.trim() || typeof edit.revision !== "string" || !edit.revision.trim())
    throw new Error("请选择有效的本地调用记录")
  if (!postalSettlementParties.includes(edit.settlementParty)) throw new Error("请选择有效的结算方")
  if (!Number.isSafeInteger(edit.requestSuccess) || edit.requestSuccess < 0) throw new Error("有效请求次数须为非负整数")
  if (edit.fromUnassigned !== undefined && typeof edit.fromUnassigned !== "boolean") throw new Error("调用记录来源无效")
  if (edit.fromUnassigned && edit.requestSuccess === 0) throw new Error("分配次数须大于 0")
}

function localEditIdentity(row: LocalApiUsage) {
  if (row.id?.trim() && row.revision?.trim()) return { id: row.id, revision: row.revision }
  return {
    id: JSON.stringify(["local", row.statisticsDetailDate, row.apiClass, row.apiType, row.apiUrl, row.subcompanyNo]),
    revision: JSON.stringify([row.id, row.revision, row.requestSuccess, row.subcompanyName, row.owner])
  }
}

export function applyTrafficFeeEdit(
  rows: LocalApiUsage[],
  edit: TrafficFeeEdit,
  party: TrafficFeeParty,
  source: { details: Row[]; dailyFees: Row[] }
) {
  validateTrafficFeeEdit(edit)
  if (!party.subcompanyNo.trim() || party.subcompanyName !== edit.settlementParty)
    throw new Error("结算方无法匹配本地子公司")
  const query = { startDate: edit.date, endDate: edit.date }
  const { details, dailyFees } = source
  let next: LocalApiUsage[]
  if (edit.fromUnassigned) {
    const record = summarizeTrafficFees(query, details, dailyFees, rows, true)
      .find((row) => row.subcompanyNo === null && row.editableRecords?.some((item) => item.id === edit.id))
      ?.editableRecords?.find((item) => item.id === edit.id)
    if (!record || record.revision !== edit.revision) throw new Error("可分配次数已变化，请重新查询")
    if (edit.requestSuccess > record.maxRequestSuccess) throw new Error("分配次数超过 12306 剩余有效请求次数")
    next = [
      ...rows,
      {
        ...party,
        statisticsDetailDate: record.date,
        apiClass: record.apiClass,
        apiType: record.apiType,
        apiUrl: record.apiUrl,
        requestSuccess: edit.requestSuccess
      }
    ]
  } else {
    const matches = rows.filter(
      (row) => row.statisticsDetailDate === edit.date && localEditIdentity(row).id === edit.id
    )
    if (matches.length !== 1 || localEditIdentity(matches[0]).revision !== edit.revision)
      throw new Error("调用记录已更新或不存在，请重新查询")
    next = rows.map((row) =>
      row === matches[0] ? { ...row, ...party, owner: party.owner, requestSuccess: edit.requestSuccess } : row
    )
  }
  summarizeTrafficFees(query, details, dailyFees, next)
  return next
}

export function summarizeTrafficFees(
  query: TrafficFeeQuery,
  details: Row[],
  dailyFees: Row[],
  localUsage: LocalApiUsage[],
  includeEditableRecords = false
): TrafficFeeRow[] {
  function dayKey(row: Row) {
    const date = String(row.statisticsDetailDate ?? "")
    const apiClass = String(row.apiClass ?? "")
    if (
      !/^\d{8}$/.test(date) ||
      date < query.startDate ||
      date > query.endDate ||
      !Object.prototype.hasOwnProperty.call(apiClasses, apiClass)
    )
      throw new Error("API 日账的调用日期或接口分类无效")
    return JSON.stringify([date, apiClass])
  }

  function detailKey(row: Row) {
    const day = dayKey(row)
    const apiType = String(row.apiType ?? "")
    if (
      !Object.prototype.hasOwnProperty.call(apiTypes, apiType) ||
      typeof row.apiUrl !== "string" ||
      !row.apiUrl.trim()
    )
      throw new Error("API 明细缺少有效的接口类型或路径")
    return JSON.stringify([day, apiType, row.apiUrl])
  }

  function count(value: unknown) {
    const result = readFen(value)
    if (result === undefined || result < 0) throw new Error("有效请求次数无效")
    return result
  }

  const known = new Map<string, number>()
  for (const row of details) {
    const key = detailKey(row)
    known.set(key, (known.get(key) ?? 0) + count(row.requestSuccess))
  }

  type Usage = Omit<TrafficFeeRow, "share" | "feeFen">
  const groupKey = (row: Pick<TrafficFeeRow, "apiType" | "subcompanyNo">) =>
    JSON.stringify([row.apiType, row.subcompanyNo])
  const byDay = new Map<string, Map<string, Usage>>()
  function add(day: string, usage: Usage) {
    if (!usage.requestSuccess) return
    const entries = byDay.get(day) ?? new Map<string, Usage>()
    byDay.set(day, entries)
    const key = groupKey(usage)
    const entry = entries.get(key)
    if (entry) entry.requestSuccess += usage.requestSuccess
    else entries.set(key, usage)
  }
  for (const row of localUsage) {
    const requestSuccess = count(row.requestSuccess)
    if (!requestSuccess) continue
    const key = detailKey(row)
    const remaining = (known.get(key) ?? 0) - requestSuccess
    if (!row.subcompanyNo.trim() || !row.subcompanyName.trim() || remaining < 0)
      throw new Error("本地子公司归属无效或有效请求次数超过 12306 明细")
    known.set(key, remaining)
    add(dayKey(row), {
      apiType: row.apiType,
      subcompanyNo: row.subcompanyNo,
      subcompanyName: row.subcompanyName,
      requestSuccess
    })
  }
  for (const [key, requestSuccess] of known) {
    const [day, apiType, apiUrl]: [string, string, string] = JSON.parse(key)
    if (!requestSuccess) continue
    const row: Usage = { apiType, subcompanyNo: null, subcompanyName: "", requestSuccess }
    add(day, row)
    if (includeEditableRecords) {
      const [date, apiClass]: [string, string] = JSON.parse(day)
      const pending = byDay.get(day)!.get(groupKey(row))!
      const records = (pending.editableRecords ??= [])
      records.push({
        date,
        apiClass,
        apiType,
        apiUrl,
        id: JSON.stringify(["unassigned", key]),
        revision: String(requestSuccess),
        fromUnassigned: true,
        requestSuccess,
        maxRequestSuccess: requestSuccess
      })
    }
  }

  const fees = new Map<string, { requestSuccess: number; feeFen: number }>()
  for (const row of dailyFees) {
    const day = dayKey(row)
    const value = row.realServiceFee
    const feeFen = Math.round(Number(value))
    if (
      fees.has(day) ||
      value === undefined ||
      String(value).trim() === "" ||
      Number(value) < 0 ||
      !Number.isSafeInteger(feeFen)
    )
      throw new Error("12306 API 日统计金额无效或存在重复记录")
    const requestSuccess = count(row.requestSuccess)
    if (!byDay.has(day) && (requestSuccess || feeFen))
      throw new Error("12306 API 日统计有费用或有效请求，但缺少对应的调用明细")
    fees.set(day, { requestSuccess, feeFen })
  }

  const totals = new Map<string, TrafficFeeRow>()
  const typeCounts = new Map<string, number>()
  for (const [day, entries] of byDay) {
    const units = [...entries].sort(([a], [b]) => a.localeCompare(b))
    const totalCount = units.reduce((total, [, row]) => total + row.requestSuccess, 0)
    const fee = fees.get(day)
    let allocated = 0
    let cumulative = 0
    for (const [key, row] of units) {
      let feeFen = null
      if (fee?.requestSuccess === totalCount) {
        cumulative += row.requestSuccess
        const rounded = Math.round(fee.feeFen * (cumulative / totalCount))
        feeFen = rounded - allocated
        allocated = rounded
      }
      typeCounts.set(row.apiType, (typeCounts.get(row.apiType) ?? 0) + row.requestSuccess)
      const total = totals.get(key)
      if (!total) {
        totals.set(key, { ...row, share: 0, feeFen })
      } else {
        total.requestSuccess += row.requestSuccess
        total.feeFen = total.feeFen === null || feeFen === null ? null : total.feeFen + feeFen
        if (row.editableRecords) (total.editableRecords ??= []).push(...row.editableRecords)
      }
    }
  }
  if (includeEditableRecords) {
    const idCounts = new Map<string, number>()
    const scopeKey = (row: LocalApiUsage, id: string) => JSON.stringify([row.statisticsDetailDate, id])
    for (const row of localUsage) {
      const key = scopeKey(row, localEditIdentity(row).id)
      idCounts.set(key, (idCounts.get(key) ?? 0) + 1)
    }
    for (const row of localUsage) {
      const identity = localEditIdentity(row)
      if (idCounts.get(scopeKey(row, identity.id)) !== 1) continue
      const remaining = known.get(detailKey(row))
      if (remaining === undefined) continue
      const key = groupKey(row)
      const entry = totals.get(key) ?? {
        subcompanyNo: row.subcompanyNo,
        subcompanyName: row.subcompanyName,
        apiType: row.apiType,
        requestSuccess: 0,
        share: 0,
        feeFen: 0
      }
      const records = (entry.editableRecords ??= [])
      records.push({
        ...identity,
        date: row.statisticsDetailDate,
        apiClass: row.apiClass,
        apiType: row.apiType,
        apiUrl: row.apiUrl,
        requestSuccess: row.requestSuccess,
        maxRequestSuccess: row.requestSuccess + remaining
      })
      totals.set(key, entry)
    }
  }
  return [...totals.values()]
    .map((row) => ({ ...row, share: row.requestSuccess / (typeCounts.get(row.apiType) || 1) }))
    .sort((a, b) => a.apiType.localeCompare(b.apiType) || b.requestSuccess - a.requestSuccess)
}
