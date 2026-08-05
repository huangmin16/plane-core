export const tableColumns = [
  { type: "index", label: "序号", width: "80", align: "center" },
  { prop: "operator", label: "操作人", width: "180", align: "center", slot: "operator" },
  { prop: "operationType", label: "操作类型", width: "150", align: "center", slot: "operationType" },
  { prop: "detail", label: "操作详情", minWidth: "300", showOverflowTooltip: true },
  { prop: "time", label: "操作时间", width: "200", align: "center", slot: "time" }
]
