import type { createOfficialClient } from "./client"
export type TrainInvoiceQuery = {
  sequenceNo: string
  ticketNo: string
  fileType: "0" | "1"
  voucherType: "1" | "2" | "5"
}
export type TrainInvoice = {
  invoiceNo: string
  sequenceNo: string
  ticketNo: string
  taxRate?: string
  taxAmount?: string
  amountExTax?: string
  refundTaxRate?: string
  invoiceFile?: string
  issueFlag?: string
  redInvoiceFile?: string
  redInvoiceNo?: string
}
export type TrainInvoiceAction = TrainInvoiceQuery & { action: "apply" | "change"; invoiceNo?: string }
export type TrainInvoiceReceipt = {
  applyStatus?: string
  applyMessage?: string
  changeStatus?: string
  changeMessage?: string
  sequenceNo?: string
  ticketNo?: string
}
export function validateTrainInvoice(query: TrainInvoiceQuery) {
  if (!query.sequenceNo.trim() || !/^\d{21}$/.test(query.ticketNo)) throw new Error("请输入订单号和21位电子客票号")
  if (!["0", "1"].includes(query.fileType) || !["1", "2", "5"].includes(query.voucherType))
    throw new Error("请选择有效的版式及开票类型")
}
// Operator fields are supplied by the authenticated backend and encrypted by its secure integration.
export function createTrainInvoiceService(
  client: ReturnType<typeof createOfficialClient>,
  identity: () => Promise<{ companyNo: string; operatorIdNo: string; operatorIdType: string; operatorName: string }>
) {
  return {
    async query(query: TrainInvoiceQuery) {
      validateTrainInvoice(query)
      const { sequenceNo, ticketNo, fileType, voucherType } = query
      return client.request<TrainInvoice>("invoiceQuery", {
        ...(await identity()),
        sequenceNo,
        ticketNo,
        fileType,
        voucherType
      })
    },
    async action(query: TrainInvoiceAction) {
      validateTrainInvoice(query)
      if (query.action !== "apply" && query.action !== "change") throw new Error("申请操作无效")
      if (query.action === "change" && !query.invoiceNo?.trim()) throw new Error("换开必须提供原电子发票号")
      const order =
        query.action === "apply"
          ? {
              sequenceNo: query.sequenceNo,
              ticketNo: query.ticketNo,
              fileType: query.fileType,
              voucherType: query.voucherType
            }
          : {
              sequenceNo: query.sequenceNo,
              ticketNo: query.ticketNo,
              fileType: query.fileType,
              invoiceNo: query.invoiceNo,
              changeReason: ""
            }
      return client.request<TrainInvoiceReceipt[]>(query.action === "apply" ? "invoiceApply" : "invoiceChange", {
        ...(await identity()),
        invoiceOrders: [order]
      })
    }
  }
}
let demoChanged = false
export async function queryTrainInvoice(query: TrainInvoiceQuery): Promise<TrainInvoice> {
  validateTrainInvoice(query)
  const { railwayDemo } = await import("./gateway")
  if (railwayDemo)
    return {
      sequenceNo: query.sequenceNo,
      ticketNo: query.ticketNo,
      invoiceNo: "DEMO-INVOICE-001",
      taxRate: "9%",
      taxAmount: "28.90",
      amountExTax: "321.10",
      refundTaxRate: "6%",
      issueFlag: demoChanged ? "E" : "R",
      ...(demoChanged ? { redInvoiceNo: "DEMO-RED-001" } : {})
    }
  const { request } = await import("@/utils/service")
  const { data } = await request<{ data: TrainInvoice }>({
    baseURL: import.meta.env.VITE_RAILWAY_API_BASE,
    url: "/railway-reconciliation/train-invoices/query",
    method: "post",
    data: query
  })
  return data
}
export async function actTrainInvoice(query: TrainInvoiceAction): Promise<TrainInvoiceReceipt[]> {
  validateTrainInvoice(query)
  if (query.action === "change" && !query.invoiceNo?.trim()) throw new Error("换开必须提供原电子发票号")
  const { railwayDemo } = await import("./gateway")
  if (railwayDemo) {
    if (query.action === "change") demoChanged = true
    return query.action === "apply"
      ? [{ applyStatus: "Y", applyMessage: "演示：开票申请提交成功，请于1小时后查询开具结果" }]
      : [{ changeStatus: "Y", changeMessage: "演示：换开申请提交成功，请于1小时后查询换开结果" }]
  }
  const { request } = await import("@/utils/service")
  const { data } = await request<{ data: TrainInvoiceReceipt[] }>({
    baseURL: import.meta.env.VITE_RAILWAY_API_BASE,
    url: "/railway-reconciliation/train-invoices/actions",
    method: "post",
    data: query
  })
  return data
}

export type TrainInvoiceSearch = {
  sequenceNo: string
  issuerName: string
  subcompanyName: string
  travelEndDate: string
}
export type TrainInvoiceListRow = TrainInvoice &
  TrainInvoiceQuery & {
    purchaserName: string
    subcompanyNo: string
    subcompanyName: string
    issuerName: string
    travelEndTime: string
  }
// Search metadata is supplied by the local order/company index, not queryInvoice.
export async function searchTrainInvoices(query: TrainInvoiceSearch): Promise<TrainInvoiceListRow[]> {
  const { railwayDemo } = await import("./gateway")
  if (railwayDemo) {
    const rows: TrainInvoiceListRow[] = Array.from({ length: 12 }, (_, index) => ({
      sequenceNo: `DEMO-ORDER-${String(index + 1).padStart(3, "0")}`,
      ticketNo: "123456789012345678" + String(index + 1).padStart(3, "0"),
      invoiceNo: `DEMO-INVOICE-${index + 1}`,
      fileType: "0",
      voucherType: "1",
      issueFlag: index % 3 === 0 ? "E" : "R",
      purchaserName: ["湖北邮政", "湖南邮政", "邮储银行"][index % 3],
      subcompanyNo: `SUB-${(index % 3) + 1}`,
      subcompanyName: ["湖北邮政", "湖南邮政", "邮储银行"][index % 3],
      issuerName: ["张三", "李四", "王五"][index % 3],
      travelEndTime: `2026-10-${String(index + 1).padStart(2, "0")} 18:30:00`,
      taxRate: "9%",
      taxAmount: "28.90",
      amountExTax: "321.10",
      refundTaxRate: "6%"
    }))
    return rows.filter(
      (row) =>
        (!query.sequenceNo || row.sequenceNo.includes(query.sequenceNo)) &&
        (!query.issuerName || row.issuerName.includes(query.issuerName)) &&
        (!query.subcompanyName || row.subcompanyName.includes(query.subcompanyName)) &&
        (!query.travelEndDate || row.travelEndTime.startsWith(query.travelEndDate))
    )
  }
  const { request } = await import("@/utils/service")
  const { data } = await request<{ data: TrainInvoiceListRow[] }>({
    baseURL: import.meta.env.VITE_RAILWAY_API_BASE,
    url: "/railway-reconciliation/train-invoices",
    method: "get",
    params: query
  })
  return data
}
