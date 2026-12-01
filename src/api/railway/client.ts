import { officialInterfaces, officialUrl, type OfficialInterface } from "./catalog"

export interface OfficialResponse<T> {
  status: boolean | "true" | "false"
  errorCode?: string
  errorMsg?: string
  data: T
}
export interface OfficialPage<T> {
  pageNum: string | number
  pageSize?: string | number
  totalPage?: string | number
  totalElements?: string | number
  content: T[]
}
export interface OfficialRequest {
  url: string
  method: "GET" | "POST"
  body: Record<string, unknown>
}
// Provided by the existing secure integration, never by entering supplier secrets in the UI.
export type OfficialTransport = (request: OfficialRequest) => Promise<OfficialResponse<unknown>>
export interface OrderQuery {
  companyNo: string
  queryType: "1"
  sequenceNo: string
  queryClass: "1" | "2" | "3" | "4" | "5" | "6" | "7"
}
export interface OrderRecord {
  sequenceNo: string
  operatorAllEncStr?: string
  tmcTicketInfos: Record<string, unknown>[]
}
export function officialDate(value: string) {
  if (!/^\d{8}$/.test(value)) throw new Error("日期须为 yyyyMMdd")
  const date = new Date(value.slice(0, 4) + "-" + value.slice(4, 6) + "-" + value.slice(6, 8) + "T00:00:00Z")
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10).replace(/-/g, "") !== value)
    throw new Error("业务日期无效")
  return value
}
export function monthDates(month: string) {
  if (!/^\d{6}$/.test(month)) throw new Error("请选择账期")
  const startDate = officialDate(month + "01")
  const lastDay = new Date(`${month.slice(0, 4)}-${month.slice(4, 6)}-01T00:00:00Z`)
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0)
  const endDate = lastDay.toISOString().slice(0, 10).replace(/-/g, "")
  return { startDate, endDate }
}

export function monthDays(month: string, through?: string) {
  const { endDate } = monthDates(month)
  const days = Array.from(
    { length: Number(endDate.slice(-2)) },
    (_, index) => month + String(index + 1).padStart(2, "0")
  )
  return through ? days.filter((day) => day <= through) : days
}

export function settlementQuarters(today: string) {
  const year = today.slice(0, 4)
  const currentQuarter = Math.ceil(Number(today.slice(4, 6)) / 3)
  return Array.from({ length: currentQuarter }, (_, index) => {
    const months = Array.from({ length: 3 }, (_, offset) => year + String(index * 3 + offset + 1).padStart(2, "0"))
    return {
      value: index + 1,
      label: `${year} 年第 ${index + 1} 季度`,
      months,
      startDate: monthDates(months[0]).startDate,
      endDate: monthDates(months[2]).endDate
    }
  })
}

export function quarterCallDates(
  period: { startDate: string; endDate: string },
  yesterday: string,
  range?: [string, string]
) {
  const latestDate = period.endDate < yesterday ? period.endDate : yesterday
  if (latestDate < period.startDate) throw new Error("所选账期暂无已结束的调用日期")

  const [startDate, endDate] = range ?? [period.startDate, latestDate]
  if (startDate < period.startDate || endDate > latestDate) {
    throw new Error("调用日期须在所选账期内，最晚可查询昨日")
  }
  return { startDate, endDate }
}

export function dateRange(companyNo: string, startDate: string, endDate: string) {
  if (!companyNo.trim()) throw new Error("企业编号必填")
  officialDate(startDate)
  officialDate(endDate)
  if (startDate > endDate) throw new Error("结束日期不能早于开始日期")
  return { companyNo: companyNo.trim(), startDate, endDate, pageNum: "0", pageSize: "100" }
}
export function buildTicketQuery(companyNo: string, date: string, pageNum = "0", pageSize = "100") {
  if (!companyNo.trim()) throw new Error("企业编号必填")
  return {
    companyNo: companyNo.trim(),
    serviceType: "03",
    serviceTypeDetail: "1",
    queryType: "1",
    statisticsDate: officialDate(date),
    pageNum,
    pageSize
  }
}
export function createOfficialClient(transport?: OfficialTransport) {
  async function request<T>(key: OfficialInterface, body: Record<string, unknown>): Promise<T> {
    if (!transport) throw new Error("尚未配置官方安全调用适配器，未发送请求")
    const response = await transport({ url: officialUrl(key), method: officialInterfaces[key].method, body })
    if (response.status !== true && response.status !== "true") throw new Error(response.errorMsg || "官方接口查询失败")
    return response.data as T
  }
  async function queryOrder(body: OrderQuery) {
    if (!body.companyNo.trim() || !body.sequenceNo.trim()) throw new Error("企业编号和订单号必填")
    const data = await request<OrderRecord[]>("order", { ...body })
    if (
      !Array.isArray(data) ||
      data.some((row) => typeof row.sequenceNo !== "string" || !Array.isArray(row.tmcTicketInfos))
    )
      throw new Error("订单响应结构异常")
    return data
  }
  async function collectPages<T>(
    key: OfficialInterface,
    body: Record<string, unknown>,
    onProgress?: (done: number, total: number) => void
  ) {
    const output: T[] = []
    let expected: number | undefined
    let expectedElements: number | undefined
    for (let index = 0; index < (expected ?? 1); index++) {
      const page = await request<OfficialPage<T>>(key, { ...body, pageNum: String(index) })
      if (!page || typeof page !== "object") throw new Error("官方分页响应结构异常")
      // The prepayment example provides totalElements and pageSize in place of totalPage.
      const ledgerCount = key === "ledger" && page.totalElements !== undefined ? Number(page.totalElements) : undefined
      const pageSize = Number(page.pageSize ?? body.pageSize)
      if (
        ledgerCount !== undefined &&
        (!/^\d+$/.test(String(page.totalElements)) ||
          !Number.isSafeInteger(ledgerCount) ||
          (expectedElements !== undefined && expectedElements !== ledgerCount))
      )
        throw new Error("预付款分页记录总数异常")
      expectedElements ??= ledgerCount
      const pages =
        page.totalPage ??
        (ledgerCount !== undefined && Number.isSafeInteger(pageSize) && pageSize > 0
          ? Math.ceil(ledgerCount / pageSize)
          : undefined)
      const total = Number(pages)
      if (
        !/^\d+$/.test(String(pages)) ||
        !Number.isSafeInteger(total) ||
        total > 10000 ||
        !/^\d+$/.test(String(page.pageNum)) ||
        Number(page.pageNum) !== index ||
        !Array.isArray(page.content) ||
        (total === 0 && page.content.length > 0)
      )
        throw new Error("官方分页数据不完整或无效")
      if (expected !== undefined && expected !== total) throw new Error("采集期间总页数变化，请重新采集")
      expected = total
      output.push(...page.content)
      onProgress?.(total === 0 ? 0 : index + 1, total)
    }
    if (expectedElements !== undefined && expectedElements !== output.length) throw new Error("预付款分页记录数不完整")
    return output
  }
  function queryTicketTotals(companyNo: string, startDate: string, endDate: string) {
    return collectPages<Record<string, unknown>>("ticketTotal", {
      ...dateRange(companyNo, startDate, endDate),
      serviceType: "03"
    })
  }
  function queryServiceTotals(companyNo: string, startDate: string, endDate: string) {
    return collectPages<Record<string, unknown>>("serviceTotal", {
      ...dateRange(companyNo, startDate, endDate),
      serviceType: "03",
      serviceTypeDetail: "1"
    })
  }
  function queryApiTotals(companyNo: string, startDate: string, endDate: string) {
    return collectPages<Record<string, unknown>>("apiTotal", dateRange(companyNo, startDate, endDate))
  }
  function queryLedger(companyNo: string, startDate: string, endDate: string, incomeExpenses?: "1" | "2") {
    return collectPages<Record<string, unknown>>("ledger", {
      ...dateRange(companyNo, startDate, endDate),
      ...(incomeExpenses ? { incomeExpenses } : {})
    })
  }
  function queryOffline(
    key: "paperSale" | "paperRefund" | "paperResign",
    companyNo: string,
    startDate: string,
    endDate: string
  ) {
    const body = dateRange(companyNo, startDate, endDate)
    const parse = (value: string) =>
      Date.parse(value.slice(0, 4) + "-" + value.slice(4, 6) + "-" + value.slice(6, 8) + "T00:00:00Z")
    if ((parse(endDate) - parse(startDate)) / 86400000 + 1 > (key === "paperSale" ? 3 : 31))
      throw new Error("超出官方线下查询日期窗口")
    return collectPages<Record<string, unknown>>(key, { ...body, queryType: "1" })
  }
  return {
    request,
    queryOrder,
    collectPages,
    queryTicketTotals,
    queryServiceTotals,
    queryApiTotals,
    queryLedger,
    queryOffline
  }
}

export const officialClient = createOfficialClient()
export async function syncTicketDay(
  client: ReturnType<typeof createOfficialClient>,
  companyNo: string,
  date: string,
  progress?: (text: string) => void
) {
  const query = buildTicketQuery(companyNo, date)
  const snapshot: { kind: "sale" | "refund" | "resign"; rows: Record<string, unknown>[] }[] = []
  for (const kind of ["sale", "refund", "resign"] as const) {
    const rows = await client.collectPages<Record<string, unknown>>(kind, query, (done, total) =>
      progress?.(officialInterfaces[kind].title + " " + done + "/" + total + " 页")
    )
    snapshot.push({ kind, rows })
  }
  // Only return a publishable snapshot after every source and page has succeeded.
  return {
    companyNo,
    statisticsDate: date,
    complete: true as const,
    collectedAt: new Date().toISOString(),
    sources: snapshot
  }
}
