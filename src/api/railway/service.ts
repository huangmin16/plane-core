import { aggregateTicketSummary, summaryFields, type SummaryDay } from "./ticket-summary"
import { summarizeServiceFeeDay } from "./service-fee-review"
import { validateApiFeeQuery, type ApiFeeQuery } from "./api-fees"
import { editServiceFee } from "./service-fee-edit"
import {
  managedOrderTicket,
  validateOrderOwnerEdit,
  type ManagedOrderTicket,
  type OrderOwnerEdit
} from "./order-management"
import { monthDates, monthDays, officialDate } from "./client"
import {
  checkMonthSubmission,
  editSettlementAmount,
  settlementMonthPage,
  validateSettlementMonth,
  type SettlementDayRef,
  type SettlementMonthQuery
} from "./settlement-month"
import { groupSettlement, markSettlementOrder, settlementReview, verifySettlementSubmission } from "./settlement-review"
import type { RailwayCommand } from "./gateway"
import { compareSnapshot, feedbackPayload, invoiceDifferences, shanghaiDate } from "./reconciliation"
import type {
  CheckPage,
  CheckSnapshot,
  DayData,
  DayFilter,
  InvoiceFields,
  InvoiceRecord,
  RailwayPage,
  TicketLine
} from "./reconciliation"
import type { createRailwaySupplier } from "./supplier"
import {
  applyTrafficFeeEdit,
  summarizeTrafficFees,
  validateTrafficFeeEdit,
  validateTrafficFeeQuery,
  type LocalApiUsage,
  type TrafficFeeParty,
  type TrafficFeeQuery
} from "./traffic-fees"

export type RailwayActor = { isSuperAdmin: boolean }

type Feedback = NonNullable<CheckSnapshot["feedback"]>
type InvoiceSync = (filter: DayFilter) => Promise<void>
type Platform = {
  defaultCompanyNo: string
  updateOrderOwner?: (companyNo: string, edit: OrderOwnerEdit) => Promise<void>
  localApiUsage?: (companyNo: string, query: TrafficFeeQuery) => Promise<LocalApiUsage[]>
  editLocalApiUsage?: (
    filter: DayFilter,
    settlementParty: string,
    update: (current: LocalApiUsage[], party: TrafficFeeParty) => LocalApiUsage[]
  ) => Promise<void>
  localTicketSummary?: (
    companyNo: string,
    month: string
  ) => Promise<Pick<SummaryDay, "date" | "group" | "bank" | "complete">[]>
  monthlyFunds?: (
    companyNo: string,
    month: string
  ) => Promise<{ openingBalanceFen: number; rechargedFen: number } | undefined>
  totalDepositedFen?: (companyNo: string) => Promise<number | undefined>
  supplier: ReturnType<typeof createRailwaySupplier>
  localDay(
    page: CheckPage,
    filter: DayFilter
  ): Promise<{
    complete: boolean
    revision: string
    rows: TicketLine[]
    settlementDates: string[]
    sequenceNos: string[]
    settlementOwners?: CheckSnapshot["settlementOwners"]
  }>
  settlementMonths?: {
    read(companyNo: string, month: string): Promise<SettlementDayRef[] | undefined>
    publish(companyNo: string, month: string, days: SettlementDayRef[]): Promise<void>
    day(filter: DayFilter, revision: string): Promise<CheckSnapshot>
  }
  snapshots: {
    publish(page: CheckPage, filter: DayFilter, snapshot: CheckSnapshot, localRevision: string): Promise<CheckSnapshot>
    editServiceFee?(
      filter: DayFilter,
      revision: string,
      update: (snapshot: CheckSnapshot) => CheckSnapshot
    ): Promise<void>
    editSettlementOrder?(
      filter: DayFilter,
      revision: string,
      update: (snapshot: CheckSnapshot) => CheckSnapshot
    ): Promise<void>
    markSettlementOrder(
      filter: DayFilter,
      revision: string,
      update: (snapshot: CheckSnapshot) => string[]
    ): Promise<string[]>
    // Check the current revision, reuse accepted receipts and serialize supplier calls.
    feedback(
      page: "settlement" | "service-fees",
      filter: DayFilter,
      revision: string,
      send: (snapshot: CheckSnapshot) => Promise<Feedback>
    ): Promise<Feedback>
  }
  paymentReminder(filter: DayFilter, amountFen: number, note: string): Promise<string>
  invoices: {
    day(filter: DayFilter): Promise<DayData["invoices"]>
    sync: InvoiceSync
    // Lock the current invoice, recheck ownership and state, and store the action receipt.
    update(filter: DayFilter, id: string, action: (record: InvoiceRecord) => Promise<string>): Promise<string>
    issue(filter: DayFilter, record: InvoiceRecord): Promise<string>
    notifyBank(filter: DayFilter, record: InvoiceRecord, note: string): Promise<string>
    notifyRailway(filter: DayFilter, record: InvoiceRecord, note: string): Promise<string>
    edit(filter: DayFilter, record: InvoiceRecord, fields: InvoiceFields): Promise<string>
  }
}

export function createRailwayService(platform: Platform) {
  const { supplier, invoices, snapshots } = platform
  const companyNo = platform.defaultCompanyNo.trim()
  if (!companyNo) throw new Error("尚未配置 12306 默认企业编号")
  async function checkDay(page: CheckPage, filter: DayFilter) {
    const local = await platform.localDay(page, filter)
    const official = await (page === "settlement"
      ? supplier.settlement(filter, local.settlementDates)
      : page === "orders"
        ? supplier.orders(filter, local.sequenceNos)
        : supplier.serviceFees(filter))
    const snapshot = {
      revision: "",
      complete: local.complete,
      official,
      local: local.rows,
      ...(page === "orders" ? {} : { settlementOwners: local.settlementOwners ?? {} })
    }
    compareSnapshot(page, snapshot)
    return snapshots.publish(page, filter, snapshot, local.revision)
  }

  async function loadSettlementMonth(month: string, refresh = false) {
    monthDates(month)
    const store = platform.settlementMonths
    if (!store) throw new Error("尚未配置账期快照存储")
    if (refresh) {
      const yesterday = shanghaiDate(new Date(Date.now() - 86400000))
      const dates = monthDays(month, yesterday)
      const localDays = []
      for (let index = 0; index < dates.length; index += 5) {
        const batch = await Promise.all(
          dates.slice(index, index + 5).map(async (date) => {
            const filter = { companyNo, date }
            return { filter, local: await platform.localDay("settlement", filter) }
          })
        )
        localDays.push(...batch)
      }
      const tickets = await supplier.settlementMonth(
        companyNo,
        localDays.flatMap(({ local }) => local.settlementDates),
        dates
      )
      const byDate = new Map<string, TicketLine[]>()
      for (const line of tickets) {
        const date = officialDate(String(line.fields.statisticsDetailDate ?? ""))
        const rows = byDate.get(date) ?? []
        rows.push(line)
        byDate.set(date, rows)
      }
      const refs: SettlementDayRef[] = []
      for (const { filter, local } of localDays) {
        const official = byDate.get(filter.date) ?? []
        const snapshot = {
          revision: "",
          official,
          local: local.rows,
          settlementOwners: local.settlementOwners ?? {},
          complete: local.complete && (!local.rows.length || local.settlementDates.length > 0)
        }
        settlementReview(snapshot)
        const published = await snapshots.publish("settlement", filter, snapshot, local.revision)
        refs.push({ date: filter.date, revision: published.revision })
      }
      await store.publish(companyNo, month, refs.reverse())
    }
    const refs = await store.read(companyNo, month)
    if (!refs) throw new Error("请先查询账期")
    return Promise.all(
      refs.map(async ({ date, revision }) => {
        const snapshot = await store.day({ companyNo, date }, revision)
        if (snapshot.revision !== revision) throw new Error("账期数据已更新，请重新查询")
        return { date, snapshot }
      })
    )
  }

  async function orderCount(date: string) {
    const orderDay = await platform.localDay("orders", { companyNo, date }).catch(() => undefined)
    if (orderDay?.complete) return new Set(orderDay.sequenceNos.map((id) => id.trim()).filter(Boolean)).size
  }

  async function loadManagedTickets(dates: string[]): Promise<ManagedOrderTicket[]> {
    const ownersByDate = new Map<string, ReturnType<Platform["localDay"]>>()
    const result: ManagedOrderTicket[] = []
    for (const settlementDate of dates) {
      const tickets = await supplier.orderManagementDay(companyNo, settlementDate)
      const byOrderDate = new Map<string, TicketLine[]>()
      for (const ticket of tickets) {
        const date = officialDate(String(ticket.fields.statisticsDetailDate ?? ""))
        const rows = byOrderDate.get(date) ?? []
        rows.push(ticket)
        byOrderDate.set(date, rows)
      }
      for (const [orderDate, rows] of byOrderDate) {
        let owners = ownersByDate.get(orderDate)
        if (!owners) {
          owners = platform.localDay("settlement", { companyNo, date: orderDate })
          ownersByDate.set(orderDate, owners)
        }
        const local = await owners
        result.push(...rows.map((line) => managedOrderTicket(line, settlementDate, orderDate, local)))
      }
    }
    return result
  }

  return {
    async updateOrderOwner(edit: OrderOwnerEdit) {
      validateOrderOwnerEdit(edit)
      if (!platform.updateOrderOwner) throw new Error("尚未配置订单归属维护")
      await platform.updateOrderOwner(companyNo, edit)
    },
    orderManagement(month: string) {
      return loadManagedTickets(monthDays(month, shanghaiDate()).reverse())
    },
    async serviceFeeSummary(month: string) {
      const dates = monthDays(month, shanghaiDate(new Date(Date.now() - 86400000)))
      const official = await supplier.serviceFeeSummary(companyNo, month)
      const summaries = []
      for (let index = 0; index < dates.length; index += 5) {
        summaries.push(
          ...(await Promise.all(
            dates.slice(index, index + 5).map(async (date) => {
              const local = await platform.localDay("service-fees", { companyNo, date })
              const records = official.filter((row) => row.statisticsDetailDate === date)
              return summarizeServiceFeeDay(date, local, records.length === 1 ? records[0] : undefined)
            })
          ))
        )
      }
      return summaries.reverse()
    },
    async ticketSummary(month: string): Promise<SummaryDay[]> {
      monthDates(month)
      const [official, local] = await Promise.all([
        supplier.ticketTotals(companyNo, month),
        platform.localTicketSummary?.(companyNo, month)
      ])
      const dates = monthDays(month, shanghaiDate(new Date(Date.now() - 86400000)))
      const publishedDates = new Set(official.map((row) => row.statisticsDate))
      const tickets = await loadManagedTickets(dates.filter((date) => publishedDates.has(date)))
      const ticketsByDate = new Map<string, ManagedOrderTicket[]>()
      for (const ticket of tickets) {
        const rows = ticketsByDate.get(ticket.settlementDate) ?? []
        rows.push(ticket)
        ticketsByDate.set(ticket.settlementDate, rows)
      }
      return dates.map((date) => {
        const rows = ticketsByDate.get(date) ?? []
        const records = official.filter((row) => row.statisticsDate === date)
        const matches = local?.filter((row) => row.date === date)
        const stored = matches?.length === 1 ? matches[0] : undefined
        const values =
          records.length === 1
            ? Object.fromEntries(
                Object.keys(summaryFields).flatMap((key) =>
                  typeof records[0][key] === "string" || typeof records[0][key] === "number"
                    ? [[key, records[0][key] as string | number]]
                    : []
                )
              )
            : undefined
        return {
          date,
          official: values,
          officialGroup: values ? aggregateTicketSummary(rows.filter((row) => row.owner === "group")) : undefined,
          officialBank: values ? aggregateTicketSummary(rows.filter((row) => row.owner === "bank")) : undefined,
          group: stored?.group,
          bank: stored?.bank,
          complete:
            records.length === 1 &&
            stored?.complete === true &&
            !!stored.group &&
            !!stored.bank &&
            rows.every((row) => row.owner !== "other"),
          orderDates: [
            ...new Set(
              [
                ...rows.map((row) => row.orderDate),
                ...records.map((row) => String(row.statisticsDetailDate ?? ""))
              ].filter((date) => /^\d{8}$/.test(date))
            )
          ]
        }
      })
    },
    async settlementMonth(query: SettlementMonthQuery, actor?: RailwayActor) {
      validateSettlementMonth(query)
      const days = await loadSettlementMonth(query.month, query.refresh === true)
      return settlementMonthPage(days, query, actor?.isSuperAdmin === true)
    },
    async accountMonth(month: string) {
      const [account, totalDepositedFen, monthlyFunds] = await Promise.all([
        supplier.accountMonth(companyNo, month),
        platform.totalDepositedFen?.(companyNo),
        platform.monthlyFunds?.(companyNo, month)
      ])
      // Reuse the order index for daily counts, with bounded concurrency.
      const dailyCosts = [...account.dailyCosts]
      for (let index = 0; index < dailyCosts.length; index += 5) {
        const batch = await Promise.all(
          dailyCosts.slice(index, index + 5).map(async (row) => ({ ...row, orderCount: await orderCount(row.date) }))
        )
        dailyCosts.splice(index, batch.length, ...batch)
      }
      return { ...account, totalDepositedFen, monthlyFunds, dailyCosts }
    },
    async apiFees(query: ApiFeeQuery) {
      validateApiFeeQuery(query)
      const { startDate, endDate, apiClass } = query
      const usage = await platform.localApiUsage?.(companyNo, { startDate, endDate }).catch(() => undefined)
      return supplier.apiFees(companyNo, query, apiClass ? usage?.filter((row) => row.apiClass === apiClass) : usage)
    },
    async trafficFees(query: TrafficFeeQuery) {
      validateTrafficFeeQuery(query)
      if (!platform.localApiUsage) throw new Error("尚未接入子公司 API 调用记录")
      const [source, usage] = await Promise.all([
        supplier.trafficFeeSource(companyNo, query),
        platform.localApiUsage(companyNo, query)
      ])
      return summarizeTrafficFees(query, source.details, source.dailyFees, usage, Boolean(platform.editLocalApiUsage))
    },
    feeMonth: (month: string) => supplier.feeMonth(companyNo, month),
    async day(page: RailwayPage, date: string, actor?: RailwayActor): Promise<DayData[RailwayPage]> {
      const filter = { companyNo, date: officialDate(date) }
      switch (page) {
        case "prepayment": {
          const [day, totalDepositedFen, count] = await Promise.all([
            supplier.prepayment(filter),
            platform.totalDepositedFen?.(companyNo),
            orderCount(date)
          ])
          return { ...day, totalDepositedFen, orderCount: count }
        }
        case "daily-fees":
          return supplier.dailyFees(filter)
        case "invoices":
          return invoices.day(filter)
        case "settlement":
          return { ...(await checkDay(page, filter)), canSubmitExceptions: actor?.isSuperAdmin === true }
        case "orders":
        case "service-fees":
          return checkDay(page, filter)
      }
    },
    async command(
      date: string,
      command: RailwayCommand,
      actor?: RailwayActor
    ): Promise<{ message: string; markedOrderIds?: string[] }> {
      const filter = { companyNo, date: officialDate(date) }
      let message: string
      switch (command.type) {
        case "edit-traffic-fee": {
          const edit = { ...command, date: filter.date }
          validateTrafficFeeEdit(edit)
          if (!platform.editLocalApiUsage) throw new Error("尚未接入本地调用记录修改服务")
          const query = { startDate: filter.date, endDate: filter.date }
          const source = await supplier.trafficFeeSource(companyNo, query)
          await platform.editLocalApiUsage(filter, edit.settlementParty, (current, party) =>
            applyTrafficFeeEdit(current, edit, party, source)
          )
          return { message: "流量费归属记录已修改" }
        }
        case "submit-settlement-month": {
          const superAdmin = actor?.isSuperAdmin === true
          if (!superAdmin) throw new Error("仅超级管理员可提交整批核对异常")
          const pending = checkMonthSubmission(await loadSettlementMonth(command.month), command.revision, superAdmin)
          let sent = 0
          for (const { date, snapshot } of pending) {
            const businessDay = { companyNo, date }
            await snapshots.feedback("settlement", businessDay, snapshot.revision, async (latest) => {
              if (latest.revision !== snapshot.revision) throw new Error("日账已更新，请重新查询账期")
              const group = groupSettlement(latest)
              verifySettlementSubmission(group, date, "1", superAdmin)
              return supplier.feedback("settlement", businessDay, group)
            })
            sent++
          }
          return { message: `已向 12306 提交 ${sent} 天的核对异常` }
        }
        case "edit-service-fee": {
          if (!snapshots.editServiceFee) throw new Error("尚未配置系统服务费修改服务")
          await snapshots.editServiceFee(filter, command.revision, (snapshot) => editServiceFee(snapshot, command))
          return { message: "系统服务费已修改并重新核对" }
        }
        case "edit-settlement-order": {
          if (!snapshots.editSettlementOrder) throw new Error("尚未配置系统订单金额修改服务")
          await snapshots.editSettlementOrder(filter, command.revision, (snapshot) =>
            editSettlementAmount(snapshot, command)
          )
          return { message: "系统金额已修改并重新核对" }
        }
        case "mark-settlement-order": {
          const markedOrderIds = await snapshots.markSettlementOrder(filter, command.revision, (snapshot) =>
            markSettlementOrder(snapshot, command.revision, command.sequenceNo, command.marked !== false)
          )
          return { message: command.marked === false ? "已取消异常标记" : "订单已标记为核对异常", markedOrderIds }
        }
        case "feedback": {
          const superAdmin = actor?.isSuperAdmin === true
          if (command.page === "settlement" && command.result === "1" && !superAdmin)
            throw new Error("仅超级管理员可提交整日核对异常")
          const result = await snapshots.feedback(command.page, filter, command.revision, async (snapshot) => {
            const scope = groupSettlement(snapshot)
            if (
              snapshot.revision !== command.revision ||
              feedbackPayload(command.page, filter, scope).statisticsFlag !== command.result
            )
              throw new Error("核对结果已变化，请重新获取")
            if (command.page === "settlement") verifySettlementSubmission(scope, date, command.result, superAdmin)
            return supplier.feedback(command.page, filter, scope)
          })
          message = result.message
          break
        }
        case "payment-reminder":
          if (!Number.isSafeInteger(command.amountFen) || command.amountFen <= 0 || !command.note.trim())
            throw new Error("请输入有效的付款金额和报账事由")
          message = await platform.paymentReminder(filter, command.amountFen, command.note.trim())
          break
        case "invoice-sync":
          await invoices.sync(filter)
          message = "服务费发票已同步"
          break
        default:
          message = await invoices.update(filter, command.id, async (record) => {
            if (command.type === "invoice-issue") {
              if (record.status !== "unissued" && record.status !== "failed") throw new Error("当前状态不能申请开票")
              return invoices.issue(filter, record)
            }
            if (!invoiceDifferences(record).length) throw new Error("当前发票没有待处理差异")
            if (command.type === "invoice-edit") {
              const fields = command.stored
              if (
                record.owner !== "subsidiary" ||
                !fields.invoiceNo.trim() ||
                !fields.title.trim() ||
                !fields.taxId.trim() ||
                !Number.isSafeInteger(fields.amountFen) ||
                fields.amountFen < 0
              )
                throw new Error("无法修改存档，请核实发票归属及字段")
              return invoices.edit(filter, record, fields)
            }
            const note = command.note?.trim()
            if (!note) throw new Error("请填写差异说明")
            if (command.type === "invoice-bank" && record.owner === "bank")
              return invoices.notifyBank(filter, record, note)
            if (command.type === "invoice-railway" && record.owner === "subsidiary")
              return invoices.notifyRailway(filter, record, note)
            throw new Error("该操作不适用当前结算方")
          })
      }
      return { message }
    }
  }
}

type InvoiceSchedule = {
  daily: (options: { name: string; timeZone: string }, run: () => Promise<void>) => void
  dueInvoiceDays: (throughDate: string) => Promise<DayFilter[]>
  sync: InvoiceSync
  recordFailure: (filter: DayFilter, error: unknown) => Promise<void>
}

export function registerRailwayInvoiceSync(schedule: InvoiceSchedule) {
  schedule.daily({ name: "railway-service-fee-invoices", timeZone: "Asia/Shanghai" }, async () => {
    const throughDate = shanghaiDate(new Date(Date.now() - 86400000))
    for (const filter of await schedule.dueInvoiceDays(throughDate)) {
      try {
        await schedule.sync(filter)
      } catch (error) {
        await schedule.recordFailure(filter, error)
      }
    }
  })
}
