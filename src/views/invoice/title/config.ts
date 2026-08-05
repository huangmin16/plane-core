export const tableColumns = [
  { type: "expand", slot: "expand" },
  { prop: "orgCode", label: "机构编号", width: "120", align: "center" },
  { prop: "orgName", label: "机构名称", minWidth: "150", showOverflowTooltip: true },
  { prop: "taxNumber", label: "纳税识别号", minWidth: "180", align: "center" },
  { prop: "titleName", label: "发票抬头", minWidth: "180", showOverflowTooltip: true },
  { prop: "bankName", label: "开户行", minWidth: "150", showOverflowTooltip: true },
  { prop: "bankAccount", label: "银行账户", minWidth: "180", align: "center" },
  { prop: "addressInfo", label: "地址信息", minWidth: "200", showOverflowTooltip: true },
  { prop: "mailProvince", label: "邮寄地址省份", width: "120", align: "center" },
  { prop: "mailCity", label: "邮寄地址城市", width: "120", align: "center" }
]
