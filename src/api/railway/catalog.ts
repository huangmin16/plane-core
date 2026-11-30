// Only endpoints transcribed from 查询类 v0.42 / 财务类 v0.29.
const base = "https://api.12306.cn/tmc/test/train/"
export const officialInterfaces = {
  invoiceQuery: {
    title: "电子发票查询",
    path: "invoice/queryInvoice/v0.1",
    method: "POST",
    source: "电子发票管理类 §2.3"
  },
  invoiceApply: {
    title: "电子发票开具申请",
    path: "invoice/applyInvoice/v0.1",
    method: "POST",
    source: "电子发票管理类 §2.1"
  },
  invoiceChange: {
    title: "电子发票换开申请",
    path: "invoice/changeInvoice/v0.1",
    method: "POST",
    source: "电子发票管理类 §2.2"
  },
  order: { title: "火车票订单查询", path: "order/queryMyOrder/v0.5", method: "POST", source: "查询类 §2.8 / 50页" },
  sale: {
    title: "售票票款明细",
    path: "finance/querySaleTicketPriceDetail/v0.2",
    method: "POST",
    source: "财务类 §2.1 / 16页"
  },
  refund: {
    title: "退票票款明细",
    path: "finance/queryReturnTicketPriceDetail/v0.1",
    method: "POST",
    source: "财务类 §2.2 / 20页"
  },
  resign: {
    title: "改签票款明细",
    path: "finance/queryResignTicketPriceDetail/v0.2",
    method: "POST",
    source: "财务类 §2.3 / 23页"
  },
  ticketTotal: {
    title: "票款总额",
    path: "finance/queryTicketPriceTotal/v0.1",
    method: "POST",
    source: "财务类 §2.4 / 28页"
  },
  ticketFeedback: {
    title: "票款对账结果通知",
    path: "finance/callBackTicketDetailAccountingResult/v0.1",
    method: "POST",
    source: "财务类 §2.5 / 31页"
  },
  serviceDetail: {
    title: "服务费明细",
    path: "finance/queryServiceFeeDetail/v0.1",
    method: "POST",
    source: "财务类 §2.6 / 34页"
  },
  serviceDay: {
    title: "服务费日总额",
    path: "finance/queryServiceFeeDayTotal/v0.1",
    method: "POST",
    source: "财务类 §2.7 / 38页"
  },
  serviceTotal: {
    title: "服务费周期总额",
    path: "finance/queryServiceFeeTotal/v0.2",
    method: "POST",
    source: "财务类 §2.8 / 41页"
  },
  serviceFeedback: {
    title: "服务费对账结果通知",
    path: "finance/callBackServiceFeeAccountingResult/v0.1",
    method: "POST",
    source: "财务类 §2.9 / 45页"
  },
  transferNotice: {
    title: "服务费已转账通知",
    path: "finance/callBackServiceFeePayment/v0.1",
    method: "POST",
    source: "财务类 §2.10 / 48页"
  },
  paperSale: {
    title: "线下已制票查询",
    path: "finance/queryPaperTicket/v0.2",
    method: "POST",
    source: "财务类 §2.11 / 49页"
  },
  paperRefund: {
    title: "线下退票查询",
    path: "finance/queryPaperTicketRefund/v0.2",
    method: "POST",
    source: "财务类 §2.12 / 53页"
  },
  paperResign: {
    title: "线下改签查询",
    path: "finance/queryPaperTicketResign/v0.2",
    method: "POST",
    source: "财务类 §2.13 / 58页"
  },
  ledger: {
    title: "预付款变动明细",
    path: "finance/queryPrepaymentDetail/v0.1",
    method: "POST",
    source: "财务类 §2.14 / 63页"
  },
  balance: {
    title: "预付款实时余额",
    path: "finance/queryPrepaymentRealTimeCash/v0.2",
    method: "GET",
    source: "财务类 §2.15 / 66页"
  },
  charges: {
    title: "退改手续费",
    path: "finance/queryServiceChargeDetail/v0.1",
    method: "POST",
    source: "财务类 §2.16 / 68页"
  },
  apiDetail: {
    title: "API 调用明细",
    path: "finance/queryApiDailyDetail/v0.2",
    method: "POST",
    source: "财务类 §2.18 / 75页"
  },
  apiDay: {
    title: "API 调用日统计",
    path: "finance/queryApiDailySummary/v0.2",
    method: "POST",
    source: "财务类 §2.20 / 82页"
  },
  apiTotal: {
    title: "API 服务费周期总额",
    path: "finance/queryApiServiceFeeTotal/v0.2",
    method: "POST",
    source: "财务类 §2.22 / 89页"
  }
} as const
export type OfficialInterface = keyof typeof officialInterfaces
export function officialUrl(key: OfficialInterface) {
  return base + officialInterfaces[key].path
}

/** Match documented endpoint paths with or without host, environment prefix and version. */
export function officialInterfaceName(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "—"
  const path = value
    .trim()
    .split(/[?#]/)[0]
    .replace(/\/+$/, "")
    .replace(/\/v\d+(?:\.\d+)*$/, "")
  const endpoint = Object.values(officialInterfaces).find((item) => {
    const suffix = item.path.replace(/\/v\d+(?:\.\d+)*$/, "")
    return path === suffix || path.endsWith("/" + suffix)
  })
  return endpoint?.title ?? "未识别接口"
}
