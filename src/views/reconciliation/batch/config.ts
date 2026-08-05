export const tableColumns = [
  { prop: "batchNo", label: "结算批次号", width: "150", align: "center", slot: "batchNo" },
  { prop: "billDate", label: "账单日期", width: "130", align: "center" },
  { prop: "reconciliationDeadline", label: "账期截止日期", width: "140", align: "center" },
  { prop: "supplier", label: "供应商", width: "120", align: "center" },
  { prop: "settlementAgency", label: "结算机构", width: "120", align: "center" },
  { prop: "orderCount", label: "订单数", width: "90", align: "center" },
  { prop: "invoiceDiscrepancy", label: "发票不符数", width: "120", align: "center" },
  { prop: "discrepancyCount", label: "差异订单数", width: "100", align: "center", slot: "discrepancyCount" },
  { prop: "supplierOrderNum", label: "供应商总金额（元）", width: "160", align: "right", slot: "amount" },
  { prop: "invoiceOffAmount", label: "发票不符订单数", width: "140", align: "center" },
  { prop: "billOffAmount", label: "账单不符订单数", width: "140", align: "center" },
  { prop: "serviceOrderNum", label: "服务商订单号", width: "130", align: "center" },
  { prop: "serviceTotalAmt", label: "服务费总金额（元）", width: "160", align: "right", slot: "amount" },
  { prop: "serviceDiscountRate", label: "服务费折扣率", width: "120", align: "center" },
  { prop: "reconciliationStatus", label: "对账状态", width: "100", align: "center", slot: "reconciliationStatus" },
  { prop: "invoiceStatus", label: "发票状态", width: "100", align: "center", slot: "invoiceStatus" },
  {
    prop: "serviceFeeInvoiceStatus",
    label: "服务费发票状态",
    width: "130",
    align: "center",
    slot: "serviceFeeInvoiceStatus"
  },
  { prop: "groupConfirmStatus", label: "集团确认状态", width: "120", align: "center", slot: "groupConfirmStatus" },
  { prop: "paymentStatus", label: "付款状态", width: "100", align: "center", slot: "paymentStatus" }
]
