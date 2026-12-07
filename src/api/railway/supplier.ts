import { apiFeePage, validateApiFeeQuery, type ApiFeeQuery, type ApiFeePage } from "./api-fees"
import type { LocalApiUsage, TrafficFeeQuery } from "./traffic-fees"
import { readFen } from "./money"
import { serviceFeeSummaryColumns, serviceFeeTicketColumns } from "./service-fee-review"
import { createOfficialClient, dateRange, monthDates, monthDays, officialDate, syncTicketDay } from "./client"
import {
  feedbackPayload,
  shanghaiDate,
  type AccountMonthData,
  type CheckSnapshot,
  type DayData,
  type DayFilter,
  type FeeMonthData,
  type Row,
  type TicketKind,
  type TicketLine
} from "./reconciliation"

function fieldsOf(row: Record<string, unknown>, keys: string[]): Row {
  if (!row || typeof row !== "object") throw new Error("12306 返回了无效明细")
  return Object.fromEntries(
    keys.flatMap((key) => {
      const value = row[key]
      return typeof value === "string" || typeof value === "number" ? [[key, value]] : []
    })
  )
}

function ticketLine(row: Record<string, unknown>, fields: Row, kind?: TicketKind): TicketLine {
  if (
    typeof row.sequenceNo !== "string" ||
    !row.sequenceNo.trim() ||
    typeof row.ticketNo !== "string" ||
    !row.ticketNo.trim()
  )
    throw new Error("12306 明细缺少订单号或票号")
  return { sequenceNo: row.sequenceNo, ticketNo: row.ticketNo, kind, fields }
}

const ticketFields = [
  "trainCode",
  "ticketPrice",
  "returnTotal",
  "returnCost",
  "resignTicketNo",
  "resignTicketPrice",
  "resignTotal",
  "resignCost",
  "actualPayment",
  "statisticsDetailDate",
  "ticketPriceDiff",
  "resignFee"
]

const serviceSummaryFields = [
  "statisticsDetailDate",
  "statisticsDate",
  "statisticsPeriodStart",
  "statisticsPeriodEnd",
  "serviceFee",
  "serviceFeeTotal",
  "serviceNumTotal",
  "statisticsFlag"
]
const apiDailyFields = [
  "apiClass",
  "statisticsDetailDate",
  "statisticsDate",
  "requestSuccess",
  "requestTotal",
  "deductCount",
  "apiCallCount",
  "realServiceFee"
]
const apiPeriodFields = [
  "apiClass",
  "statisticsPeriodStart",
  "statisticsPeriodEnd",
  "statisticsDate",
  "requestSuccess",
  "requestTotal",
  "serviceFee",
  "deductTotalCount",
  "apiCallCount",
  "realServiceFee"
]

function previousDate(date: string) {
  const day = new Date(`${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() - 1)
  return day.toISOString().slice(0, 10).replace(/-/g, "")
}

function sumAmounts(rows: Record<string, unknown>[] | undefined, field: string, fractional = false) {
  if (!rows?.length) return
  let sum = 0
  for (const row of rows) {
    const value = row[field]
    const amount =
      fractional && (typeof value === "number" || (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value)))
        ? Number(value)
        : readFen(value)
    if (amount === undefined || !Number.isFinite(amount)) return
    sum += amount
  }
  return Math.abs(sum) <= Number.MAX_SAFE_INTEGER ? sum : undefined
}

export function createRailwaySupplier(client: ReturnType<typeof createOfficialClient>) {
  async function ticketsBySettlementDate(filter: DayFilter, orderDate?: string, extraFields: string[] = []) {
    const snapshot = await syncTicketDay(client, filter.companyNo, filter.date)
    return snapshot.sources.flatMap(({ kind, rows }) =>
      rows.flatMap((row) => {
        if (orderDate && officialDate(String(row.statisticsDetailDate ?? "")) !== orderDate) return []
        return [
          ticketLine(
            row,
            fieldsOf(
              row,
              orderDate
                ? ticketFields.filter((field) => field !== "statisticsDetailDate")
                : [...ticketFields, ...extraFields]
            ),
            kind
          )
        ]
      })
    )
  }

  async function serviceFees(filter: DayFilter, endDate = filter.date) {
    const rows = await client.collectPages<Record<string, unknown>>("serviceDetail", {
      ...dateRange(filter.companyNo, filter.date, endDate),
      queryType: "1",
      serviceType: "03",
      serviceTypeDetail: "1"
    })
    return rows.map((row) => {
      const fields = fieldsOf(row, [
        ...Object.keys(serviceFeeTicketColumns).filter((key) => key !== "hasEncryptedPassenger"),
        "serviceFee",
        "statisticsDetailDate"
      ])
      if (typeof row.allEncStr === "string" && row.allEncStr.trim()) fields.hasEncryptedPassenger = "1"
      return ticketLine(row, fields)
    })
  }

  function serviceDayTotals(companyNo: string, startDate: string, endDate: string, queryType: "1" | "2" = "2") {
    return client.collectPages<Record<string, unknown>>("serviceDay", {
      ...dateRange(companyNo, startDate, endDate),
      queryType,
      serviceType: "03",
      serviceTypeDetail: "1"
    })
  }

  function apiByStatisticsDate(companyNo: string, startDate: string, endDate: string) {
    // The supplier's daily endpoint filters by API call date, one day before the statistics date.
    return client.collectPages<Record<string, unknown>>(
      "apiDay",
      dateRange(companyNo, previousDate(startDate), previousDate(endDate))
    )
  }

  async function accountRange(
    companyNo: string,
    startDate: string,
    endDate: string,
    days: string[]
  ): Promise<AccountMonthData> {
    const balance = await client.request<Record<string, unknown>>("balance", { companyNo })
    const ledger = await client.queryLedger(companyNo, startDate, endDate)
    const [tickets, service, api] = await Promise.allSettled([
      client.queryTicketTotals(companyNo, startDate, endDate),
      serviceDayTotals(companyNo, startDate, endDate),
      apiByStatisticsDate(companyNo, startDate, endDate)
    ])
    // The prepayment ledger is returned newest first. Use the last reported balance of each transaction day.
    const balances = new Map<string, string | number>()
    for (const { tradeDate, accountCash } of ledger) {
      if (
        typeof tradeDate === "string" &&
        (typeof accountCash === "number" || (typeof accountCash === "string" && accountCash.trim())) &&
        !balances.has(tradeDate)
      )
        balances.set(tradeDate, accountCash)
    }
    const onDate = (result: PromiseSettledResult<Record<string, unknown>[]>, date: string) =>
      result.status === "fulfilled" ? result.value.filter((row) => row.statisticsDate === date) : undefined
    return {
      balance: fieldsOf(balance, [
        "realTimeCash",
        "frozenAmount",
        "realDateTime",
        "firstThresholdValue",
        "secondThresholdValue"
      ]),
      dailyCosts: days.map((date) => {
        const ticketRows = onDate(tickets, date)
        return {
          date,
          ticketStatisticsFlags: [
            ...new Set(
              (ticketRows ?? []).flatMap((row) =>
                typeof row.statisticsFlag === "string" || typeof row.statisticsFlag === "number"
                  ? [String(row.statisticsFlag)]
                  : []
              )
            )
          ],
          serviceStatisticsFlags: [
            ...new Set(
              (onDate(service, date) ?? []).flatMap((row) =>
                typeof row.statisticsFlag === "string" || typeof row.statisticsFlag === "number"
                  ? [String(row.statisticsFlag)]
                  : []
              )
            )
          ],
          bookingFen: sumAmounts(ticketRows, "ticketPriceSaleTotal"),
          resignOldTicketFen: sumAmounts(ticketRows, "resignOldTicketPriceTotal"),
          ticketSaleCount: sumAmounts(ticketRows, "ticketSaleSum"),
          ticketReturnCount: sumAmounts(ticketRows, "ticketReturnSum"),
          ticketResignCount: sumAmounts(ticketRows, "ticketResignSum"),
          refundFen: sumAmounts(ticketRows, "ticketPriceReturnTotal"),
          refundFeeFen: sumAmounts(ticketRows, "returnCostTotal"),
          changeFeeFen: sumAmounts(ticketRows, "resignCostTotal"),
          ticketFen: sumAmounts(ticketRows, "netTicketPrice"),
          serviceFen: sumAmounts(onDate(service, date), "serviceFeeTotal"),
          apiFen: sumAmounts(onDate(api, date), "realServiceFee", true),
          accountCash: balances.get(date)
        }
      }),
      ledger: ledger.map((row) =>
        fieldsOf(row, [
          "tradeDate",
          "accountStartDate",
          "accountEndDate",
          "incomeExpenses",
          "tradeTotal",
          "accountCash"
        ])
      )
    }
  }

  return {
    async serviceFeeSummary(companyNo: string, month: string) {
      const { startDate, endDate } = monthDates(month)
      const rows = await serviceDayTotals(companyNo, startDate, endDate, "1")
      return rows.map((row) =>
        fieldsOf(row, [
          ...Object.keys(serviceFeeSummaryColumns),
          "statisticsDetailDate",
          "serviceFeeTotal",
          "serviceNumTotal"
        ])
      )
    },
    async trafficFeeSource(companyNo: string, query: TrafficFeeQuery) {
      const params = { ...dateRange(companyNo, query.startDate, query.endDate), pageSize: "500" }
      const [details, dailyFees] = await Promise.all([
        client.collectPages<Row>("apiDetail", params),
        client.collectPages<Row>("apiDay", params)
      ])
      return { details, dailyFees }
    },
    ticketTotals: (companyNo: string, month: string) => {
      const { startDate, endDate } = monthDates(month)
      return client.queryTicketTotals(companyNo, startDate, endDate)
    },
    async apiFees(companyNo: string, query: ApiFeeQuery, localUsage?: LocalApiUsage[]): Promise<ApiFeePage> {
      validateApiFeeQuery(query)
      const params = {
        ...dateRange(companyNo, query.startDate, query.endDate),
        pageSize: "500",
        ...(query.apiClass ? { apiClass: query.apiClass } : {})
      }
      const [dailyFees, details] = await Promise.all([
        client.collectPages<Row>("apiDay", params),
        client.collectPages<Row>("apiDetail", params).catch(() => undefined)
      ])
      const rows = dailyFees.map((row) => fieldsOf(row, ["companyNo", "serviceFee", ...apiDailyFields]))
      return apiFeePage(rows, query.page, details, localUsage)
    },
    async prepayment({ companyNo, date }: DayFilter): Promise<DayData["prepayment"]> {
      const {
        balance,
        ledger,
        dailyCosts: [cost]
      } = await accountRange(companyNo, date, date, [date])
      return {
        balance,
        ledger,
        dailyCosts: { ticketFen: cost.ticketFen, serviceFen: cost.serviceFen, apiFen: cost.apiFen }
      }
    },
    accountMonth(companyNo: string, month: string) {
      const { startDate, endDate } = monthDates(month)
      return accountRange(companyNo, startDate, endDate, monthDays(month, shanghaiDate()))
    },
    orderManagementDay(companyNo: string, date: string) {
      return ticketsBySettlementDate({ companyNo, date }, undefined, ["resignTrainCode"])
    },
    async settlement(filter: DayFilter, settlementDates: string[]) {
      officialDate(filter.date)
      if (!settlementDates.length) throw new Error("缺少该订单日已完整出账的结账日期")
      const result: TicketLine[] = []
      for (const date of new Set(settlementDates)) {
        result.push(...(await ticketsBySettlementDate({ ...filter, date }, filter.date)))
      }
      return result
    },
    async settlementMonth(companyNo: string, settlementDates: string[], orderDates: string[] = []) {
      const result: TicketLine[] = []
      for (const date of new Set(settlementDates)) {
        result.push(...(await ticketsBySettlementDate({ companyNo, date })))
      }
      if (!orderDates.length || !result.some((line) => line.kind === "sale")) return result
      const fees = await serviceFees({ companyNo, date: orderDates[0] }, orderDates[orderDates.length - 1])
      const key = (line: TicketLine) => JSON.stringify([line.sequenceNo, line.ticketNo])
      const byTicket = new Map(fees.map((line) => [key(line), line.fields.serviceFee]))
      return result.map((line) => {
        const serviceFee = byTicket.get(key(line))
        return line.kind === "sale" && serviceFee !== undefined
          ? { ...line, fields: { ...line.fields, serviceFee } }
          : line
      })
    },
    async orders(filter: DayFilter, sequenceNos: string[]) {
      const result: TicketLine[] = []
      for (const sequenceNo of new Set(sequenceNos)) {
        const rows = await client.queryOrder({
          companyNo: filter.companyNo,
          queryType: "1",
          sequenceNo,
          queryClass: "5"
        })
        for (const order of rows) {
          if (order.sequenceNo !== sequenceNo) throw new Error("12306 返回的订单号与请求不一致")
          for (const row of order.tmcTicketInfos) {
            const values = fieldsOf(row, [
              "statusCode",
              "trainCode",
              "fromStationName",
              "toStationName",
              "trainDate",
              "ticketPrice"
            ])
            result.push(
              ticketLine(
                { ...row, sequenceNo },
                {
                  ticketStatus: values.statusCode,
                  trainCode: values.trainCode,
                  fromStation: values.fromStationName,
                  toStation: values.toStationName,
                  departureDate: values.trainDate,
                  ticketPrice: values.ticketPrice
                }
              )
            )
          }
        }
      }
      return result
    },
    serviceFees,
    async dailyFees(filter: DayFilter) {
      const service = await serviceFees(filter)
      const api = await client.collectPages<Record<string, unknown>>(
        "apiDay",
        dateRange(filter.companyNo, filter.date, filter.date)
      )
      return {
        service,
        api: api.map((row) =>
          fieldsOf(row, ["apiClass", "requestSuccess", "requestTotal", "deductCount", "apiCallCount", "realServiceFee"])
        )
      }
    },
    async feeMonth(companyNo: string, month: string): Promise<FeeMonthData> {
      const { startDate, endDate } = monthDates(month)
      const inMonth = (row: Record<string, unknown>) =>
        typeof row.statisticsDate === "string" && row.statisticsDate >= startDate && row.statisticsDate <= endDate
      const daily = await serviceDayTotals(companyNo, startDate, endDate)
      const serviceDay = daily.filter(inMonth)
      const totals = await client.queryServiceTotals(companyNo, startDate, endDate)
      const apiTotal = await client.queryApiTotals(companyNo, startDate, endDate)
      const api = await apiByStatisticsDate(companyNo, startDate, endDate)
      const orderDates = serviceDay
        .map((row) => row.statisticsDetailDate)
        .filter((date): date is string => typeof date === "string" && /^\d{8}$/.test(date))
        .sort()
      const service = orderDates.length
        ? await serviceFees({ companyNo, date: orderDates[0] }, orderDates[orderDates.length - 1])
        : []
      return {
        serviceDay: serviceDay.map((row) => fieldsOf(row, serviceSummaryFields)),
        serviceTotal: totals.filter(inMonth).map((row) => fieldsOf(row, serviceSummaryFields)),
        apiTotal: apiTotal.filter(inMonth).map((row) => fieldsOf(row, apiPeriodFields)),
        service: service.filter((row) => inMonth(row.fields)),
        api: api.filter(inMonth).map((row) => fieldsOf(row, apiDailyFields))
      }
    },
    async feedback(page: "settlement" | "service-fees", filter: DayFilter, snapshot: CheckSnapshot) {
      const payload = feedbackPayload(page, filter, snapshot)
      const accepted = await client.request<unknown>(
        page === "settlement" ? "ticketFeedback" : "serviceFeedback",
        payload
      )
      if (accepted !== true && accepted !== "true") throw new Error("12306 未确认接受核对结果，请核实平台状态")
      return { result: payload.statisticsFlag as "1" | "2", message: "12306 已接受核对结果" }
    }
  }
}
