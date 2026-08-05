export const tableColumns = [
  { prop: "supplier", label: "供应商", minWidth: "150", align: "center" },
  { prop: "settlementAgency", label: "结算机构", width: "150", align: "center" },
  { prop: "batchNo", label: "账单批次", width: "150", align: "center" },
  { prop: "billPeriod", label: "账期", width: "120", align: "center" },
  { prop: "orderType", label: "订单类型", width: "120", align: "center" },
  { prop: "serviceFee", label: "服务费金额", width: "150", align: "right", slot: "serviceFee" },
  { prop: "score", label: "评分", width: "100", align: "center", slot: "score" },
  { prop: "discountRate", label: "折扣率", width: "100", align: "center" },
  { prop: "finalAmount", label: "最终金额", width: "150", align: "right", slot: "finalAmount" },
  { prop: "invoiceStatus", label: "发票状态", width: "120", align: "center", slot: "invoiceStatus" }
]
