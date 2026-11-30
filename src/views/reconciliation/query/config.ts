// 主行列：基本信息
export const tableColumns: Array<{
  prop: string
  label: string
  width?: string
  minWidth?: string
  align: string
  slot?: string
}> = [
  { prop: "settlementParty", label: "结算方", width: "100", align: "center" },
  { prop: "supplier", label: "供应商", width: "100", align: "center" },
  { prop: "accountPeriod", label: "账期", width: "100", align: "center" },
  { prop: "billNo", label: "账单编号", width: "140", align: "center" },
  { prop: "orderNo", label: "订单编号", width: "150", align: "center", slot: "orderNo" },
  { prop: "originalOrderNo", label: "原订单号", width: "140", align: "center" },
  { prop: "employee", label: "出差人", width: "100", align: "center" },
  { prop: "batchNo", label: "结算批次", width: "140", align: "center" },
  { prop: "orderType", label: "订单类型", width: "100", align: "center" },
  { prop: "booker", label: "预定人", width: "100", align: "center" }
]

// 账单类型与费用列：账单类型在主行/对比行都显示（内部/外部），3个费用字段在两行都显示
export const billTypeAndFeeColumns = [
  { prop: "billType", label: "账单类型", width: "100", align: "center" },
  { prop: "bookingFee", label: "预订费", width: "120", align: "right" }
  // { prop: "cancellationFee", label: "退订费", width: "120", align: "right" },
  // { prop: "serviceFee", label: "服务费", width: "120", align: "right" }
]

// 交易类 v0.41：订票、退票及改签的金额字段（单位：分）。
export const trainFeeColumns = [
  { prop: "billType", label: "账单类型", width: "100", align: "center" },
  { prop: "ticketPriceAll", label: "总票价", width: "120", align: "right" },
  { prop: "ticketPrice", label: "原票面价格", width: "120", align: "right" },
  { prop: "returnPrice", label: "退票款", width: "120", align: "right" },
  { prop: "refundCost", label: "退票手续费", width: "120", align: "right" },
  { prop: "resignReturnCost", label: "改签退票费", width: "120", align: "right" },
  { prop: "resignFee", label: "改签费", width: "120", align: "right" },
  { prop: "returnTotal", label: "改签差价", width: "120", align: "right" },
  { prop: "returnFact", label: "改签实际总退款", width: "145", align: "right" },
  { prop: "amount", label: "改签实际支付金额", width: "155", align: "right" }
]
