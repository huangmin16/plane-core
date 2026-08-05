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
