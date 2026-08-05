export const tableColumns = [
  { prop: "instName", label: "结算方", width: "100", align: "center", slot: "instName" },
  { prop: "orderNo", label: "预订单号", width: "350", align: "center" },
  { prop: "channelName", label: "供应商", width: "100", align: "center" },
  { prop: "invoiceDate", label: "开票时间", width: "120", align: "center", slot: "dateTime" },
  { prop: "taxpayername", label: "收票单位", width: "100", align: "center" },
  { prop: "taxpayerId", label: "收票单位税号", width: "120", align: "center" },
  { prop: "checkStatus", label: "核对状态", width: "100", align: "center" },
  { prop: "accStatDate", label: "账单周期", width: "160", align: "center" },
  { prop: "batchNo", label: "结算批次", minWidth: "180", align: "center" },
  { prop: "outOrderId", label: "服务商订单号", width: "320", align: "center" },
  { prop: "travelId", label: "申请单号", width: "120", align: "center" }
]
