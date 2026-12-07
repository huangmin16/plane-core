import { validateApiFeeQuery, type ApiFeeQuery, type ApiFeePage } from "./api-fees"
import { editServiceFee, type ServiceFeeEdit } from "./service-fee-edit"
import { monthDates, officialDate } from "./client"
import {
  managedOrderTicket,
  previousOrderMonth,
  validateOrderOwnerEdit,
  type ManagedOrderTicket,
  type OrderOwnerEdit
} from "./order-management"
import {
  checkMonthSubmission,
  editSettlementAmount,
  type SettlementEdit,
  settlementMonthPage,
  validateSettlementMonth,
  type SettlementMonthPage,
  type SettlementMonthQuery
} from "./settlement-month"
import { groupSettlement, markSettlementOrder, verifySettlementSubmission } from "./settlement-review"
import { feedbackPayload, invoiceDifferences, shanghaiDate } from "./reconciliation"
import type { AccountMonthData, DayData, FeeMonthData, InvoiceFields, RailwayPage } from "./reconciliation"
import { validateTrafficFeeQuery, type TrafficFeeEdit, type TrafficFeeQuery, type TrafficFeeRow } from "./traffic-fees"

export type RailwayCommand =
  | ({ type: "edit-service-fee" } & ServiceFeeEdit)
  | ({ type: "edit-traffic-fee" } & Omit<TrafficFeeEdit, "date">)
  | { type: "payment-reminder"; amountFen: number; note: string }
  | { type: "feedback"; page: "settlement" | "service-fees"; revision: string; result: "1" | "2" }
  | { type: "submit-settlement-month"; month: string; revision: string }
  | ({ type: "edit-settlement-order" } & SettlementEdit)
  | { type: "mark-settlement-order"; revision: string; sequenceNo: string; marked?: boolean }
  | { type: "invoice-sync" }
  | { type: "invoice-issue" | "invoice-bank" | "invoice-railway"; id: string; note?: string }
  | { type: "invoice-edit"; id: string; stored: InvoiceFields }

type Receipt = { message: string; markedOrderIds?: string[] }
type RailwayGateway = {
  day<P extends RailwayPage>(page: P, date: string): Promise<DayData[P]>
  command(date: string, command: RailwayCommand): Promise<Receipt>
}

const railwayApiBase = import.meta.env.VITE_RAILWAY_API_BASE?.trim()
export const railwayDemo = import.meta.env.MODE === "mock" || !railwayApiBase

export async function queryAccountMonth(month: string): Promise<AccountMonthData> {
  monthDates(month)
  if (railwayDemo) return (await import("./demo")).demoAccountMonth(month)
  const { request } = await import("@/utils/service")
  const { data } = await request<{ data: AccountMonthData }>({
    baseURL: railwayApiBase,
    url: "/railway-reconciliation/prepayment",
    method: "get",
    params: { month },
    timeout: 60000
  })
  return data
}

export async function querySettlementMonth(query: SettlementMonthQuery): Promise<SettlementMonthPage> {
  validateSettlementMonth(query)
  if (railwayDemo) {
    const { demoSettlementMonth } = await import("./demo")
    return settlementMonthPage(demoSettlementMonth(query.month), query, true)
  }
  const { request } = await import("@/utils/service")
  const { data } = await request<{ data: SettlementMonthPage }>({
    baseURL: railwayApiBase,
    url: "/railway-reconciliation/settlement",
    method: "get",
    params: query,
    timeout: 60000
  })
  return data
}

const demoOrderOwners = new Map<string, OrderOwnerEdit["owner"]>()

export async function queryOrderManagement(month: string): Promise<ManagedOrderTicket[]> {
  monthDates(month)
  if (railwayDemo) {
    const { demoSettlementMonth } = await import("./demo")
    return demoSettlementMonth(month).flatMap(({ date, snapshot }) =>
      snapshot.official.map((line) => {
        const owner = demoOrderOwners.get(line.sequenceNo)
        const local = owner
          ? { settlementOwners: { [line.sequenceNo]: owner } }
          : month === previousOrderMonth() && /[123]$/.test(line.sequenceNo)
            ? {}
            : snapshot
        return managedOrderTicket(line, date, date, local)
      })
    )
  }
  const { request } = await import("@/utils/service")
  const { data } = await request<{ data: ManagedOrderTicket[] }>({
    baseURL: railwayApiBase,
    url: "/railway-reconciliation/order-management",
    method: "get",
    params: { month },
    timeout: 120000
  })
  return data
}

export async function updateOrderOwner(edit: OrderOwnerEdit): Promise<void> {
  validateOrderOwnerEdit(edit)
  if (railwayDemo) {
    demoOrderOwners.set(edit.sequenceNo, edit.owner)
    return
  }
  const { request } = await import("@/utils/service")
  await request({
    baseURL: railwayApiBase,
    url: "/railway-reconciliation/order-management",
    method: "post",
    data: edit
  })
}

export async function queryApiFees(query: ApiFeeQuery): Promise<ApiFeePage> {
  validateApiFeeQuery(query)
  if (railwayDemo) return (await import("./demo")).demoApiFees(query)
  const { request } = await import("@/utils/service")
  const { data } = await request<{ data: ApiFeePage }>({
    baseURL: railwayApiBase,
    url: "/railway-reconciliation/api-fees",
    method: "get",
    params: query,
    timeout: 60000
  })
  return data
}

export async function queryFeeMonth(month: string): Promise<FeeMonthData> {
  monthDates(month)
  if (railwayDemo) return (await import("./demo")).demoFeeMonth(month)
  const { request } = await import("@/utils/service")
  const { data } = await request<{ data: FeeMonthData }>({
    baseURL: railwayApiBase,
    url: "/railway-reconciliation/daily-fees",
    method: "get",
    params: { month },
    timeout: 60000
  })
  return data
}

export async function queryTrafficFees(query: TrafficFeeQuery): Promise<TrafficFeeRow[]> {
  validateTrafficFeeQuery(query)
  if (railwayDemo) return (await import("./demo")).demoTrafficFees(query)
  const { request } = await import("@/utils/service")
  const { data } = await request<{ data: TrafficFeeRow[] }>({
    baseURL: railwayApiBase,
    url: "/railway-reconciliation/traffic-fees",
    method: "get",
    params: query,
    timeout: 60000
  })
  return data
}

const live: RailwayGateway = {
  async day(page, date) {
    const { request } = await import("@/utils/service")
    const result = await request<{ data: DayData[typeof page] }>({
      baseURL: railwayApiBase,
      url: "/railway-reconciliation/" + page,
      method: "get",
      params: { date },
      timeout: 60000
    })
    return result.data
  },
  async command(date, command) {
    const { request } = await import("@/utils/service")
    const result = await request<{ data: Receipt }>({
      baseURL: railwayApiBase,
      url: "/railway-reconciliation/actions",
      method: "post",
      data: { ...command, date },
      timeout: 60000
    })
    if (!result.data?.message) throw new Error("业务服务未返回处理回执，请核实操作结果")
    return result.data
  }
}

const demo: RailwayGateway = {
  async day(page, date) {
    return (await import("./demo")).demoDay(date)[page]
  },
  async command(date, command) {
    const { demoDay, demoSettlementMonth } = await import("./demo")
    const day = demoDay(date)
    switch (command.type) {
      case "edit-traffic-fee":
        return (await import("./demo")).demoEditTrafficFee({ ...command, date })
      case "submit-settlement-month": {
        const pending = checkMonthSubmission(demoSettlementMonth(command.month), command.revision, true)
        for (const { date } of pending)
          demoDay(date).settlement.feedback = { result: "1", message: "演示异常回执已生成" }
        return { message: `已生成 ${pending.length} 天的演示异常回执` }
      }
      case "edit-service-fee": {
        day["service-fees"] = {
          ...editServiceFee(day["service-fees"], command),
          revision: day["service-fees"].revision + "-edit"
        }
        return { message: "系统服务费已修改并重新核对" }
      }
      case "edit-settlement-order": {
        day.settlement = {
          ...editSettlementAmount(day.settlement, command),
          revision: day.settlement.revision + "-edit"
        }
        return { message: "系统金额已修改并重新核对" }
      }
      case "mark-settlement-order": {
        const markedOrderIds = markSettlementOrder(
          day.settlement,
          command.revision,
          command.sequenceNo,
          command.marked !== false
        )
        day.settlement.markedOrderIds = markedOrderIds
        return { message: command.marked === false ? "已取消异常标记" : "订单已标记为核对异常", markedOrderIds }
      }
      case "feedback": {
        const snapshot = day[command.page]
        const scope = groupSettlement(snapshot)
        if (command.revision !== snapshot.revision) throw new Error("日账已更新，请重新核对")
        if (command.page === "settlement")
          verifySettlementSubmission(scope, date, command.result, snapshot.canSubmitExceptions === true)
        if (feedbackPayload(command.page, { companyNo: "DEMO", date }, scope).statisticsFlag !== command.result)
          throw new Error("核对结果已变化，请重新获取")
        snapshot.feedback ??= { result: command.result, message: "演示核对回执已生成" }
        if (command.page === "service-fees")
          snapshot.official = snapshot.official.map((line) => ({
            ...line,
            fields: { ...line.fields, statisticsFlag: snapshot.feedback!.result }
          }))
        return { message: snapshot.feedback.message }
      }
      case "payment-reminder":
        if (!Number.isSafeInteger(command.amountFen) || command.amountFen <= 0 || !command.note.trim())
          throw new Error("请输入有效的付款金额和报账事由")
        return { message: "演示报账付款提醒已生成" }
      case "invoice-sync":
        day.invoices.sync.lastRunAt = new Date().toISOString()
        return { message: "演示发票同步已完成" }
      default: {
        const invoice = day.invoices.invoices.find((item) => item.id === command.id)
        if (!invoice) throw new Error("找不到发票记录")
        if (command.type === "invoice-issue") {
          if (invoice.status !== "unissued" && invoice.status !== "failed") throw new Error("当前状态不能申请开票")
          invoice.status = "pending"
          invoice.handling = "演示开票申请已提交"
          return { message: invoice.handling }
        }
        if (!invoiceDifferences(invoice).length) throw new Error("当前发票没有待处理差异")
        const owner = command.type === "invoice-bank" ? "bank" : "subsidiary"
        if (invoice.owner !== owner) throw new Error("该操作不适用当前结算方")
        if (command.type === "invoice-edit") {
          invoice.stored = { ...command.stored }
          invoice.handling = "演示存档信息已更新"
        } else {
          if (!command.note?.trim()) throw new Error("请填写差异说明")
          invoice.handling = command.type === "invoice-bank" ? "演示差异已推送银行" : "演示差异已反馈 12306"
        }
        return { message: invoice.handling }
      }
    }
  }
}

function validateDate(value: string) {
  const date = officialDate(value)
  if (date > shanghaiDate()) throw new Error("请选择今天或历史日期")
  return date
}

export const railwayGateway: RailwayGateway = {
  day: (page, date) => (railwayDemo ? demo : live).day(page, validateDate(date)),
  command: (date, command) => (railwayDemo ? demo : live).command(validateDate(date), command)
}
