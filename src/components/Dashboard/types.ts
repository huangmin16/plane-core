export type MapLevel = "china" | "province" | "city"

export interface MapRegion {
  adcode: number
  name: string
  level: MapLevel
  parent: number | null
  /** 合成展示边界的范围说明。 */
  boundaryNote?: string
}

export interface DashboardSummary {
  totalOrders: string | number
  totalAmount: string | number
  unpaidOrderPercentage: number
  unpaidAmountPercentage: number
  totalOrderCount: number
  unpaidOrderCount: number
  totalAmountNum: number
  unpaidAmountNum: number
  differenceOrderTotal: number
  differenceInvoiceTotal: number
  flightDifferenceOrders: number
  flightDifferenceInvoices: number
  hotelDifferenceOrders: number
  hotelDifferenceInvoices: number
  trainDifferenceOrders: number
  trainDifferenceInvoices: number
}

export interface DashboardRegion {
  /** 优先通过行政区代码匹配；省略时按同级完整名称匹配。 */
  adcode?: number
  name: string
  orders: number
  amount: number
  children?: DashboardRegion[]
}

export interface DashboardData {
  summary: DashboardSummary
  /** 省 → 市 → 区县；直辖市为省级 → 区县。 */
  regions: DashboardRegion[]
}

export interface RegionSelection {
  adcode: number
  name: string
  data?: DashboardRegion
}
