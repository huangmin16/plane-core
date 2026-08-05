export type ParamType = "switch" | "month_date" | "multi_select" | "text" | "json"

export interface ParamItem {
  id: number
  paramCode: string
  paramName: string
  paramType: ParamType
  paramValue: Record<string, any>
  description: string
  updateTime: string
  updater: string
}

export interface ParamConfig {
  paramCode: string
  paramName: string
  paramType: ParamType
  description: string
  defaultValue: Record<string, any>
  options?: { label: string; value: string }[]
}

export const tableColumns = [
  { prop: "paramCode", label: "参数编码", align: "center", width: "180" },
  { prop: "paramName", label: "参数名称", align: "center", width: "180" },
  { prop: "paramType", label: "参数类型", align: "center", width: "100" },
  { prop: "description", label: "说明", align: "center", showOverflowTooltip: true },
  { prop: "updateTime", label: "修改时间", align: "center", width: "180" },
  { prop: "updater", label: "修改人", align: "center", width: "120" }
]

export const orgOptions = [
  { label: "集团总部", value: "ORG001" },
  { label: "北京分公司", value: "ORG002" },
  { label: "上海分公司", value: "ORG003" },
  { label: "广州分公司", value: "ORG004" },
  { label: "深圳分公司", value: "ORG005" }
]

export const paramConfigs: ParamConfig[] = [
  {
    paramCode: "TRAIN_BOOKING_ENABLE",
    paramName: "火车预订开关",
    paramType: "switch",
    description: "控制是否开放火车票预订功能",
    defaultValue: { enabled: false }
  },
  {
    paramCode: "BILL_RECONCILIATION_DEADLINE",
    paramName: "月度账单对账截止日期",
    paramType: "month_date",
    description: "配置当前对账周期的截止日期",
    defaultValue: { month: 1, day: 31 }
  },
  {
    paramCode: "TRAVEL_ORG_ENABLE",
    paramName: "核算主体出行功能",
    paramType: "multi_select",
    description: "选择开启出行功能的核算主体",
    defaultValue: { orgList: [] },
    options: orgOptions
  }
]

export const monthNames = [
  "一月",
  "二月",
  "三月",
  "四月",
  "五月",
  "六月",
  "七月",
  "八月",
  "九月",
  "十月",
  "十一月",
  "十二月"
]

export const getDaysInMonth = (year: number, month: number): number => {
  return new Date(year, month, 0).getDate()
}

export const formatParamValue = (paramType: ParamType, paramValue: Record<string, any>): string => {
  if (paramType === "switch") {
    return paramValue.enabled ? "已开启" : "已关闭"
  }
  if (paramType === "month_date") {
    const day = paramValue.day ?? 31
    const month = new Date().getMonth() + 1
    return `${monthNames[month - 1]}${day}日`
  }
  if (paramType === "multi_select") {
    const orgList = paramValue.orgList ?? []
    if (orgList.length === 0) return "未选择"
    return orgList.map((code: string) => orgOptions.find((o) => o.value === code)?.label ?? code).join("、")
  }
  if (paramType === "text") {
    return paramValue.text ?? ""
  }
  return JSON.stringify(paramValue)
}
