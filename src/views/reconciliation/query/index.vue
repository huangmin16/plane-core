<script lang="ts" setup>
import { computed, onMounted, reactive, ref } from "vue"
import { useRoute } from "vue-router"
import { ElMessage } from "element-plus"
import { formatYuan } from "@/api/railway/money"
import { settlementParties } from "@/api/railway/settlement-parties"
import SearchForm from "@/components/SearchForm/index.vue"
import { tableColumns, billTypeAndFeeColumns, trainFeeColumns } from "./config"
import ViewOrderDialog from "./components/ViewOrderDialog.vue"
import RecheckDialog from "./components/RecheckDialog.vue"
import RemoveOrdersDialog from "./components/RemoveOrdersDialog.vue"
import PullOrdersDialog from "./components/PullOrdersDialog.vue"
import ChangeSettlementDialog from "./components/ChangeSettlementDialog.vue"
import { useCrossPageTableSelection } from "@/hooks/useCrossPageTableSelection"

const { trainOnly = false } = defineProps<{ trainOnly?: boolean }>()

defineOptions({
  name: "OrderReconciliationQuery"
})

const route = useRoute()

const previousMonth = new Date()
previousMonth.setMonth(previousMonth.getMonth() - 1, 15)
const defaultPeriod = `${previousMonth.getFullYear()}-${String(previousMonth.getMonth() + 1).padStart(2, "0")}`
const isBank = computed(() => trainOnly && searchForm.value.settlementParty === "邮储银行")
const bankConfirmed = reactive<Record<string, boolean>>({})
const bankKey = computed(() => `${searchForm.value.settlementParty}/${searchForm.value.accountPeriod}`)
const bankRows = computed(() =>
  allTableData.value.filter(
    (row) => row.settlementParty === "邮储银行" && row.accountPeriod === searchForm.value.accountPeriod
  )
)
const canConfirmBank = computed(
  () =>
    isBank.value &&
    bankRows.value.length > 0 &&
    !bankRows.value.some((row) => row.reconciliationStatus.includes("异常")) &&
    !bankConfirmed[bankKey.value]
)
function bankAction(action: number) {
  if (!isBank.value || !bankRows.value.length || (action === 3 && !canConfirmBank.value)) return
  if (action === 3) bankConfirmed[bankKey.value] = true
  ElMessage.success(["", "演示：银行订单已推送", "演示：银行对账结果已拉取", "演示：数据已确认"][action])
}
// 搜索表单
const searchForm = ref({
  settlementParty: "湖北邮政",
  accountPeriod: defaultPeriod,
  orderNo: "",
  travelAppNo: "",
  employeeName: "",
  batchNo: "",
  supplier: "",
  invoiceStatus: "",
  billStatus: "",
  reconciliationStatus: trainOnly ? "" : "账单异常",
  dateRange: []
})

const activeOrderType = ref<"flight" | "train" | "hotel" | "taxi">(trainOnly ? "train" : "flight")

const orderTypeTextMap: Record<"flight" | "train" | "hotel" | "taxi", string> = {
  flight: "机票",
  train: "火车票",
  hotel: "酒店",
  taxi: "打车"
}

// 供应商选项
const supplierOptions = [
  { label: "差壹", value: "chaiyi" },
  { label: "梓如", value: "ziru" }
]

// 发票状态选项
const invoiceStatusOptions = [
  { label: "未开票", value: "unbilled" },
  { label: "已开票", value: "billed" },
  { label: "发票不符", value: "discrepancy" }
]

// 账单状态选项
const billStatusOptions = [
  { label: "未出账", value: "unbilled" },
  { label: "已出账", value: "billed" },
  { label: "账单不符", value: "discrepancy" }
]

// 状态选项
const reconciliationStatusOptions = [
  { label: "全部", value: "" },
  { label: "对账中", value: "对账中" },
  { label: "对账完成", value: "对账完成" },
  { label: "状态异常", value: "状态异常" },
  { label: "账单异常", value: "账单异常" },
  { label: "发票异常", value: "发票异常" }
]

// 搜索栏配置
const searchFormItems: any[] = [
  { type: "input", label: "订单号", prop: "orderNo" },
  { type: "input", label: "出差申请单号", prop: "travelAppNo" },
  { type: "input", label: "员工姓名", prop: "employeeName" },
  { type: "input", label: "结算批次", prop: "batchNo" },
  { type: "select", label: "供应商", prop: "supplier", options: supplierOptions },
  { type: "select", label: "发票状态", prop: "invoiceStatus", options: invoiceStatusOptions },
  { type: "select", label: "账单状态", prop: "billStatus", options: billStatusOptions },
  { type: "select", label: "对账状态", prop: "reconciliationStatus", options: reconciliationStatusOptions },
  { type: "date-picker", label: "订单时间", prop: "dateRange", dateType: "daterange" }
]

// 模拟的批次下订单数据（折叠卡片展示使用）
const batchOrdersData = ref([
  {
    orderNo: "SUB-ORD-001",
    passenger: "张三",
    flightNo: "MU5101",
    departure: "北京",
    arrival: "上海",
    amount: 1250.0
  },
  {
    orderNo: "SUB-ORD-002",
    passenger: "李四",
    flightNo: "CA1801",
    departure: "北京",
    arrival: "广州",
    amount: 1500.0
  },
  {
    orderNo: "SUB-ORD-003",
    passenger: "王五",
    flightNo: "ZH9001",
    departure: "深圳",
    arrival: "成都",
    amount: 800.0
  }
])

// 表格数据（包含内部和外部两套账单数据）
const originalTableData = [
  {
    orderNo: "TKT202403150001",
    travelAppNo: "TRV20240315001",
    batchNo: "BATCH-202403-01",
    orderType: "预订",
    productType: "机票",
    supplier: "差壹",
    employee: "张三",
    booker: "张三",
    settlementParty: "北京分行",
    accountPeriod: "2024-03",
    billNo: "BILL-001",
    originalOrderNo: "ORG-001",
    billTypeInternal: "内部账单",
    billTypeExternal: "外部账单",
    bookingFeeInternal: 1200.0,
    bookingFeeExternal: 1250.0,
    cancellationFeeInternal: 0,
    cancellationFeeExternal: 0,
    serviceFeeInternal: 45.0,
    serviceFeeExternal: 50.0,
    orderAmount: 1250.0,
    billAmount: 1250.0,
    invoiceStatus: "已开票",
    billStatus: "已出账",
    reconciliationStatus: "对账完成",
    paymentStatus: "已付款",
    orderTime: "2024-03-15 10:30:00"
  },
  {
    orderNo: "HTL202403150002",
    travelAppNo: "TRV20240315001",
    batchNo: "BATCH-202403-01",
    orderType: "预订",
    productType: "酒店",
    supplier: "差壹",
    employee: "张三",
    booker: "张三",
    settlementParty: "北京分行",
    accountPeriod: "2024-03",
    billNo: "BILL-002",
    originalOrderNo: "ORG-002",
    billTypeInternal: "内部账单",
    billTypeExternal: "外部账单",
    bookingFeeInternal: 800.0,
    bookingFeeExternal: 800.0,
    cancellationFeeInternal: 0,
    cancellationFeeExternal: 0,
    serviceFeeInternal: 25.0,
    serviceFeeExternal: 30.0,
    orderAmount: 800.0,
    billAmount: 850.0,
    invoiceStatus: "待开票",
    billStatus: "已出账",
    reconciliationStatus: trainOnly ? "" : "账单异常",
    paymentStatus: "未付款",
    orderTime: "2024-03-15 14:20:00"
  },
  {
    orderNo: "TRN202403160001",
    travelAppNo: "TRV20240316002",
    batchNo: "BATCH-202403-01",
    orderType: "退订",
    productType: "火车票",
    supplier: "梓如",
    employee: "李四",
    booker: "李四",
    settlementParty: "上海分行",
    accountPeriod: "2024-03",
    billNo: "BILL-003",
    originalOrderNo: "ORG-003",
    billTypeInternal: "内部账单",
    billTypeExternal: "外部账单",
    bookingFeeInternal: 0,
    bookingFeeExternal: 0,
    cancellationFeeInternal: 340.0,
    cancellationFeeExternal: 350.0,
    serviceFeeInternal: 18.0,
    serviceFeeExternal: 20.0,
    orderAmount: 350.0,
    billAmount: 350.0,
    invoiceStatus: "已开票",
    billStatus: "已出账",
    reconciliationStatus: "对账完成",
    paymentStatus: "付款中",
    orderTime: "2024-03-16 09:15:00"
  },
  {
    orderNo: "TKT202403160002",
    travelAppNo: "TRV20240316003",
    batchNo: "BATCH-202403-02",
    orderType: "改签",
    productType: "机票",
    supplier: "梓如",
    employee: "王五",
    booker: "王五",
    settlementParty: "广州分行",
    accountPeriod: "2024-03",
    billNo: "BILL-004",
    originalOrderNo: "ORG-004",
    billTypeInternal: "内部账单",
    billTypeExternal: "外部账单",
    bookingFeeInternal: 2050.0,
    bookingFeeExternal: 2100.0,
    cancellationFeeInternal: 95.0,
    cancellationFeeExternal: 100.0,
    serviceFeeInternal: 55.0,
    serviceFeeExternal: 60.0,
    orderAmount: 2100.0,
    billAmount: 2100.0,
    invoiceStatus: "已开票",
    billStatus: "未出账",
    reconciliationStatus: "对账完成",
    paymentStatus: "未付款",
    orderTime: "2024-03-16 11:45:00"
  },
  {
    orderNo: "HTL202403170001",
    travelAppNo: "TRV20240317001",
    batchNo: "BATCH-202403-02",
    orderType: "预订",
    productType: "酒店",
    supplier: "梓如",
    employee: "赵六",
    booker: "赵六",
    settlementParty: "深圳分行",
    accountPeriod: "2024-03",
    billNo: "BILL-005",
    originalOrderNo: "ORG-005",
    billTypeInternal: "内部账单",
    billTypeExternal: "外部账单",
    bookingFeeInternal: 1150.0,
    bookingFeeExternal: 1200.0,
    cancellationFeeInternal: 0,
    cancellationFeeExternal: 0,
    serviceFeeInternal: 35.0,
    serviceFeeExternal: 40.0,
    orderAmount: 1200.0,
    billAmount: 1250.0,
    invoiceStatus: "待开票",
    billStatus: "已出账",
    reconciliationStatus: trainOnly ? "" : "账单异常",
    paymentStatus: "未付款",
    orderTime: "2024-03-17 16:30:00"
  },
  {
    orderNo: "TAXI202403180001",
    travelAppNo: "TRV20240318001",
    batchNo: "BATCH-202403-03",
    orderType: "预订",
    productType: "打车",
    supplier: "梓如",
    employee: "赵六",
    booker: "赵六",
    settlementParty: "杭州分行",
    accountPeriod: "2024-03",
    billNo: "BILL-006",
    originalOrderNo: "ORG-006",
    billTypeInternal: "内部账单",
    billTypeExternal: "外部账单",
    bookingFeeInternal: 80.0,
    bookingFeeExternal: 85.0,
    cancellationFeeInternal: 0,
    cancellationFeeExternal: 0,
    serviceFeeInternal: 3.0,
    serviceFeeExternal: 5.0,
    orderAmount: 85.0,
    billAmount: 85.0,
    invoiceStatus: "已开票",
    billStatus: "已出账",
    reconciliationStatus: "对账完成",
    paymentStatus: "已付款",
    orderTime: "2024-03-18 08:20:00"
  },
  // 打车订单数据补充
  {
    orderNo: "TAXI202403180002",
    travelAppNo: "TRV20240318002",
    batchNo: "BATCH-202403-03",
    orderType: "预订",
    productType: "打车",
    supplier: "差壹",
    employee: "孙七",
    booker: "孙七",
    settlementParty: "南京分行",
    accountPeriod: "2024-03",
    billNo: "BILL-007",
    originalOrderNo: "ORG-007",
    billTypeInternal: "内部账单",
    billTypeExternal: "外部账单",
    bookingFeeInternal: 120.0,
    bookingFeeExternal: 125.0,
    cancellationFeeInternal: 0,
    cancellationFeeExternal: 0,
    serviceFeeInternal: 4.0,
    serviceFeeExternal: 6.0,
    orderAmount: 125.0,
    billAmount: 130.0,
    invoiceStatus: "待开票",
    billStatus: "已出账",
    reconciliationStatus: trainOnly ? "" : "账单异常",
    paymentStatus: "未付款",
    orderTime: "2024-03-18 09:45:00"
  },
  {
    orderNo: "TAXI202403190001",
    travelAppNo: "TRV20240319001",
    batchNo: "BATCH-202403-04",
    orderType: "预订",
    productType: "打车",
    supplier: "梓如",
    employee: "周八",
    booker: "周八",
    settlementParty: "武汉分行",
    accountPeriod: "2024-03",
    billNo: "BILL-008",
    originalOrderNo: "ORG-008",
    billTypeInternal: "内部账单",
    billTypeExternal: "外部账单",
    bookingFeeInternal: 65.0,
    bookingFeeExternal: 65.0,
    cancellationFeeInternal: 0,
    cancellationFeeExternal: 0,
    serviceFeeInternal: 2.0,
    serviceFeeExternal: 3.0,
    orderAmount: 65.0,
    billAmount: 65.0,
    invoiceStatus: "发票不符",
    billStatus: "已出账",
    reconciliationStatus: "发票异常",
    paymentStatus: "未付款",
    orderTime: "2024-03-19 14:30:00"
  },
  {
    orderNo: "TAXI202403200001",
    travelAppNo: "TRV20240320001",
    batchNo: "BATCH-202403-04",
    orderType: "预订",
    productType: "打车",
    supplier: "差壹",
    employee: "吴九",
    booker: "吴九",
    settlementParty: "西安分行",
    accountPeriod: "2024-03",
    billNo: "BILL-009",
    originalOrderNo: "ORG-009",
    billTypeInternal: "内部账单",
    billTypeExternal: "外部账单",
    bookingFeeInternal: 95.0,
    bookingFeeExternal: 100.0,
    cancellationFeeInternal: 0,
    cancellationFeeExternal: 0,
    serviceFeeInternal: 3.0,
    serviceFeeExternal: 5.0,
    orderAmount: 100.0,
    billAmount: 100.0,
    invoiceStatus: "已开票",
    billStatus: "已出账",
    reconciliationStatus: "对账中",
    paymentStatus: "付款中",
    orderTime: "2024-03-20 11:20:00"
  },
  {
    orderNo: "TAXI202403210001",
    travelAppNo: "TRV20240321001",
    batchNo: "BATCH-202403-05",
    orderType: "预订",
    productType: "打车",
    supplier: "梓如",
    employee: "郑十",
    booker: "郑十",
    settlementParty: "重庆分行",
    accountPeriod: "2024-03",
    billNo: "BILL-010",
    originalOrderNo: "ORG-010",
    billTypeInternal: "内部账单",
    billTypeExternal: "外部账单",
    bookingFeeInternal: 150.0,
    bookingFeeExternal: 155.0,
    cancellationFeeInternal: 0,
    cancellationFeeExternal: 0,
    serviceFeeInternal: 5.0,
    serviceFeeExternal: 8.0,
    orderAmount: 155.0,
    billAmount: 160.0,
    invoiceStatus: "待开票",
    billStatus: "未出账",
    reconciliationStatus: trainOnly ? "" : "账单异常",
    paymentStatus: "未付款",
    orderTime: "2024-03-21 16:45:00"
  },
  {
    orderNo: "TAXI202403220001",
    travelAppNo: "TRV20240322001",
    batchNo: "BATCH-202403-05",
    orderType: "预订",
    productType: "打车",
    supplier: "差壹",
    employee: "钱十一",
    booker: "钱十一",
    settlementParty: "天津分行",
    accountPeriod: "2024-03",
    billNo: "BILL-011",
    originalOrderNo: "ORG-011",
    billTypeInternal: "内部账单",
    billTypeExternal: "外部账单",
    bookingFeeInternal: 45.0,
    bookingFeeExternal: 45.0,
    cancellationFeeInternal: 0,
    cancellationFeeExternal: 0,
    serviceFeeInternal: 2.0,
    serviceFeeExternal: 2.0,
    orderAmount: 45.0,
    billAmount: 45.0,
    invoiceStatus: "已开票",
    billStatus: "已出账",
    reconciliationStatus: "对账完成",
    paymentStatus: "已付款",
    orderTime: "2024-03-22 08:15:00"
  }
]

const feeColumns = computed(() => (trainOnly ? trainFeeColumns : billTypeAndFeeColumns))
function demoTrainFees(index: number): Record<string, number> {
  switch (index % 3) {
    case 0:
      return { ticketPriceAll: 35000 }
    case 1:
      return { ticketPrice: 35000, returnPrice: 33250, refundCost: 1750 }
    default:
      return {
        ticketPriceAll: 40000,
        resignReturnCost: 0,
        resignFee: 1750,
        returnTotal: 5000,
        returnFact: 35000,
        amount: 41750
      }
  }
}
function trainFeeAmount(row: any, field: string) {
  return formatYuan((row._isDetailRow ? row.trainFeesExternal : row.trainFeesInternal)?.[field])
}
const trainRows = settlementParties.flatMap((party, partyIndex) =>
  Array.from({ length: 12 }, (_, index) => ({
    ...originalTableData.find((row) => row.productType === "火车票")!,
    orderNo: `TRAIN-${partyIndex + 1}-${index + 1}`,
    orderType: ["预订", "退订", "改签"][index % 3],
    trainFeesInternal: demoTrainFees(index),
    trainFeesExternal: { ...demoTrainFees(index), ...(index % 3 === 0 ? { ticketPriceAll: 35100 } : {}) },
    settlementParty: party,
    accountPeriod: defaultPeriod,
    supplier: "12306",
    batchNo: `BATCH-${partyIndex + 1}`,
    orderTime: `${defaultPeriod}-${String(index + 1).padStart(2, "0")} 09:00:00`,
    reconciliationStatus: ["账单异常", "对账完成", "对账中"][index % 3]
  }))
)
const allTableData = ref(trainOnly ? trainRows : [...originalTableData])
const tableData = ref([...originalTableData])

const tableRef = ref<any>(null)
const rowKey = (row: any) => {
  // 为每行生成唯一的 key
  if (row._isDetailRow) {
    return `${row.orderNo}-detail`
  }
  return row.orderNo
}

// Pagination
const paginationData = reactive({
  total: originalTableData.length,
  currentPage: 1,
  pageSize: 5
})

const pagedTableData = computed(() => {
  const start = (paginationData.currentPage - 1) * paginationData.pageSize
  const end = start + paginationData.pageSize

  // 从原始数据中获取对应分页的主行
  const mainRows = tableData.value.slice(start, end)

  // 为每个主行添加对应的对比行
  const expanded: any[] = []
  mainRows.forEach((row) => {
    expanded.push({ ...row, _isDetailRow: false })
    expanded.push({
      ...row,
      _isDetailRow: true,
      _masterOrderNo: row.orderNo
    })
  })

  return expanded
})

const {
  selectedRows: selectedOrders,
  selectedCount,
  getKey: getRowKey,
  clearSelection: clearSelected,
  handleSelectionChange,
  syncSelection: syncTableSelection
} = useCrossPageTableSelection<any>({
  tableRef,
  rowKey,
  pageData: pagedTableData,
  watchSources: [() => paginationData.currentPage, () => paginationData.pageSize, () => tableData.value]
})

const handleSizeChange = (val: number) => {
  paginationData.pageSize = val
  paginationData.currentPage = 1
  // 触发请求
}

const handleCurrentChange = (val: number) => {
  paginationData.currentPage = val
  // 触发请求
}

const handleSearch = () => {
  // 模拟过滤逻辑
  const status = searchForm.value.reconciliationStatus
  const batchNo = searchForm.value.batchNo
  const productTypeText = orderTypeTextMap[activeOrderType.value]

  let filteredData = [...allTableData.value]

  filteredData = filteredData.filter((item) => item.productType === productTypeText)
  if (trainOnly)
    filteredData = filteredData.filter(
      (item) =>
        item.settlementParty === searchForm.value.settlementParty &&
        item.accountPeriod === searchForm.value.accountPeriod
    )

  if (trainOnly && searchForm.value.orderNo)
    filteredData = filteredData.filter((item) => item.orderNo.includes(searchForm.value.orderNo))

  if (status) {
    filteredData = filteredData.filter((item) => item.reconciliationStatus === status)
  }

  if (batchNo) {
    filteredData = filteredData.filter((item) => item.batchNo === batchNo)
  }

  tableData.value = filteredData
  paginationData.total = filteredData.length
  paginationData.currentPage = 1
  clearSelected()
  syncTableSelection()
}

const handleReset = () => {
  searchForm.value = {
    settlementParty: "湖北邮政",
    accountPeriod: defaultPeriod,
    orderNo: "",
    travelAppNo: "",
    employeeName: "",
    batchNo: "",
    supplier: "",
    invoiceStatus: "",
    billStatus: "",
    reconciliationStatus: trainOnly ? "" : "账单异常",
    dateRange: []
  }
  handleSearch()
}

onMounted(() => {
  // 从路由参数中获取批次号
  if (route.query.batchNo) {
    searchForm.value.batchNo = route.query.batchNo as string
    searchForm.value.reconciliationStatus = "" // 清除默认状态，显示该批次所有订单
  }
  handleSearch()
})

// 合并单元格逻辑 - 主行与对比行合并
const spanMethod = ({ rowIndex, column }: any) => {
  const isMainRow = rowIndex % 2 === 0

  // 根据列的标签来判断列的类型
  const columnLabel = column.label

  // 选择框和基本信息列：主行合并两行，对比行隐藏
  if (
    column.type === "selection" ||
    columnLabel === "选择" ||
    tableColumns.some((col: any) => col.label === columnLabel)
  ) {
    if (isMainRow) {
      return { rowspan: 2, colspan: 1 }
    } else {
      return { rowspan: 0, colspan: 0 }
    }
  }

  // 账单类型和费用列：都显示（不隐藏），不合并
  if (columnLabel === "账单类型" || columnLabel === "预订费" || columnLabel === "退订费" || columnLabel === "服务费") {
    return { rowspan: 1, colspan: 1 }
  }

  // 操作栏：主行合并两行，对比行隐藏
  if (columnLabel === "操作") {
    if (isMainRow) {
      return { rowspan: 2, colspan: 1 }
    } else {
      return { rowspan: 0, colspan: 0 }
    }
  }
}

// 弹窗相关逻辑
const viewOrderDialogRef = ref<InstanceType<typeof ViewOrderDialog> | null>(null)

// 重新核对弹窗逻辑
const recheckDialogRef = ref<InstanceType<typeof RecheckDialog> | null>(null)

const removeOrdersDialogRef = ref<InstanceType<typeof RemoveOrdersDialog> | null>(null)
const pullOrdersDialogRef = ref<InstanceType<typeof PullOrdersDialog> | null>(null)
const changeSettlementDialogRef = ref<InstanceType<typeof ChangeSettlementDialog> | null>(null)

// 操作方法
const handleView = (row: any) => {
  if (isBank.value) return
  viewOrderDialogRef.value?.open(row, batchOrdersData.value)
}

const handleRecheck = (row: any) => {
  if (isBank.value) return
  recheckDialogRef.value?.open(row)
}

const handleRemoveFromBatch = (row: any) => {
  if (isBank.value) return
  removeOrdersDialogRef.value?.open([row])
}

const handleRemoveSelected = () => {
  if (isBank.value) return
  removeOrdersDialogRef.value?.open(selectedOrders.value)
}

const handleConfirmRemove = (orders: any[]) => {
  if (isBank.value) return
  const keys = new Set(orders.map(getRowKey))
  allTableData.value = allTableData.value.filter((row) => !keys.has(getRowKey(row)))
  clearSelected()
  handleSearch()
  ElMessage.success(`已移除 ${keys.size} 笔订单`)
}

const handlePullOrders = (row: any) => {
  if (isBank.value) return
  pullOrdersDialogRef.value?.open(row)
}

const handleConfirmPullOrders = () => {
  // 拉取订单成功的处理
}

const handleChangeSettlement = () => {
  if (isBank.value) return
  changeSettlementDialogRef.value?.open(selectedOrders.value)
}

const handleConfirmChangeSettlement = (orders: any[], settlementParty: string) => {
  if (isBank.value) return
  // 更新表格中对应订单的结算方
  orders.forEach((order) => {
    const found = allTableData.value.find((item) => item.orderNo === order.orderNo)
    if (found) {
      found.settlementParty = settlementParty
    }
  })
  clearSelected()
  handleSearch()
}
</script>
<template>
  <div class="app-container">
    <!-- 查询条件 -->
    <el-card shadow="never" class="search-wrapper">
      <el-form v-if="trainOnly" inline @submit.prevent="handleSearch">
        <el-form-item label="结算方"
          ><el-select v-model="searchForm.settlementParty" style="width: 180px" @change="handleSearch"
            ><el-option v-for="party in settlementParties" :key="party" :label="party" :value="party" /></el-select
        ></el-form-item>
        <el-form-item label="账期"
          ><el-date-picker
            v-model="searchForm.accountPeriod"
            type="month"
            value-format="YYYY-MM"
            :clearable="false"
            @change="handleSearch"
        /></el-form-item>
        <el-form-item label="订单号"><el-input v-model="searchForm.orderNo" clearable /></el-form-item>
        <el-form-item label="对账状态"
          ><el-select v-model="searchForm.reconciliationStatus" clearable style="width: 160px"
            ><el-option
              v-for="option in reconciliationStatusOptions"
              :key="option.value"
              :label="option.label"
              :value="option.value" /></el-select
        ></el-form-item>
        <el-form-item
          ><el-button type="primary" native-type="submit">查询</el-button
          ><el-button @click="handleReset">重置</el-button></el-form-item
        >
      </el-form>
      <SearchForm
        v-else
        v-model="searchForm"
        :form-items="searchFormItems"
        @search="handleSearch"
        @reset="handleReset"
      />
    </el-card>

    <!-- 数据表格 -->
    <el-card shadow="never">
      <el-tabs v-if="!trainOnly" v-model="activeOrderType" class="mb-4" @tab-change="handleSearch">
        <el-tab-pane label="飞机" name="flight" />
        <el-tab-pane label="火车" name="train" />
        <el-tab-pane label="酒店" name="hotel" />
        <el-tab-pane label="打车" name="taxi" />
      </el-tabs>

      <div v-if="isBank" class="table-toolbar">
        <el-button type="primary" :disabled="!bankRows.length" @click="bankAction(1)">推送银行订单</el-button>
        <el-button :disabled="!bankRows.length" @click="bankAction(2)">拉取银行对账结果</el-button>
        <el-button :disabled="!canConfirmBank" @click="bankAction(3)">数据确认</el-button>
        <el-tag type="warning">演示数据</el-tag>
      </div>
      <div v-else class="table-toolbar">
        <el-button v-if="!trainOnly" type="primary" :disabled="selectedCount === 0" @click="handleChangeSettlement"
          >修改结算方</el-button
        >
        <el-button type="danger" :disabled="selectedCount === 0" @click="handleRemoveSelected">移除</el-button>
        <span v-if="selectedCount > 0" class="selected-count">已选 {{ selectedCount }} 笔</span>
      </div>

      <el-table
        ref="tableRef"
        :data="pagedTableData"
        :row-key="rowKey"
        border
        stripe
        style="width: 100%"
        :row-class-name="(data: any) => (data.row._isDetailRow ? 'detail-row' : '')"
        :span-method="spanMethod"
        @selection-change="handleSelectionChange"
      >
        <el-table-column
          v-if="!isBank"
          type="selection"
          width="45"
          reserve-selection
          fixed="left"
          :selectable="(row: any) => !row._isDetailRow"
        />

        <!-- 主行：显示基本信息 -->
        <template v-for="col in tableColumns" :key="`main-${col.prop}`">
          <el-table-column
            :prop="col.prop"
            :label="col.label"
            :width="col.width"
            :min-width="col.minWidth"
            :align="col.align"
          >
            <template #default="{ row }">
              <template v-if="!row._isDetailRow">
                <el-link v-if="col.slot === 'orderNo'" type="primary">{{ row.orderNo }}</el-link>
                <template v-else>
                  {{ row[col.prop] }}
                </template>
              </template>
            </template>
          </el-table-column>
        </template>

        <!-- 账单类型、预订费、退订费、服务费 -->
        <template v-for="col in feeColumns" :key="`fee-${col.prop}`">
          <el-table-column :prop="col.prop" :label="col.label" :width="col.width" :align="col.align">
            <template #default="{ row }">
              <template v-if="col.prop === 'billType'">
                <!-- 账单类型：主行显示内部，对比行显示外部 -->
                {{ row._isDetailRow ? row.billTypeExternal : row.billTypeInternal }}
              </template>
              <template v-else-if="trainOnly">{{ trainFeeAmount(row, col.prop) }}</template>
              <template v-else-if="col.prop === 'bookingFee'">
                <!-- 预订费：主行显示内部，对比行显示外部 -->
                ¥ {{ (row._isDetailRow ? row.bookingFeeExternal : row.bookingFeeInternal || 0).toFixed(2) }}
              </template>
              <template v-else-if="col.prop === 'cancellationFee'">
                <!-- 退订费：主行显示内部，对比行显示外部 -->
                ¥ {{ (row._isDetailRow ? row.cancellationFeeExternal : row.cancellationFeeInternal || 0).toFixed(2) }}
              </template>
              <template v-else-if="col.prop === 'serviceFee'">
                <!-- 服务费：主行显示内部，对比行显示外部 -->
                ¥ {{ (row._isDetailRow ? row.serviceFeeExternal : row.serviceFeeInternal || 0).toFixed(2) }}
              </template>
            </template>
          </el-table-column>
        </template>

        <el-table-column
          v-if="!isBank"
          label="操作"
          :width="trainOnly ? 152 : undefined"
          :min-width="trainOnly ? undefined : 320"
          fixed="right"
          align="center"
        >
          <template #default="{ row }">
            <template v-if="!row._isDetailRow">
              <el-button
                v-if="trainOnly && !row.reconciliationStatus?.includes('异常')"
                size="small"
                type="primary"
                link
                @click="handleView(row)"
                >查看</el-button
              >
              <el-button
                v-if="trainOnly && row.reconciliationStatus?.includes('异常')"
                size="small"
                type="danger"
                link
                @click="handleRemoveFromBatch(row)"
                >移除</el-button
              >
              <el-button
                v-if="row.reconciliationStatus && row.reconciliationStatus.includes('异常')"
                size="small"
                type="warning"
                link
                @click="handleRecheck(row)"
              >
                修改
              </el-button>
              <el-button
                v-if="row.reconciliationStatus && row.reconciliationStatus.includes('异常')"
                size="small"
                type="success"
                link
                @click="handlePullOrders(row)"
              >
                拉取订单
              </el-button>
            </template>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页组件 -->
      <div class="pagination-container">
        <el-pagination
          v-model:current-page="paginationData.currentPage"
          v-model:page-size="paginationData.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="paginationData.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handleCurrentChange"
        />
      </div>
    </el-card>

    <!-- 批次订单详情弹窗 -->
    <ViewOrderDialog ref="viewOrderDialogRef" />

    <!-- 重新核对弹窗 -->
    <RecheckDialog ref="recheckDialogRef" />

    <RemoveOrdersDialog ref="removeOrdersDialogRef" @confirm="handleConfirmRemove" />

    <!-- 拉取订单弹窗 -->
    <PullOrdersDialog ref="pullOrdersDialogRef" @confirm="handleConfirmPullOrders" />

    <!-- 修改结算方弹窗 -->
    <ChangeSettlementDialog ref="changeSettlementDialogRef" @confirm="handleConfirmChangeSettlement" />
  </div>
</template>

<style lang="scss" scoped>
.app-container {
  padding: 20px;
}
.mb-4 {
  margin-bottom: 20px;
}
.search-wrapper {
  margin-bottom: 20px;
  :deep(.el-card__body) {
    padding-bottom: 2px;
  }
}
.text-danger {
  color: var(--el-color-danger);
  font-weight: bold;
}
.table-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.selected-count {
  color: var(--el-text-color-regular);
}
.pagination-container {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}

:deep(.detail-row) {
  background-color: #fafafa !important;
  font-size: 13px;
}

:deep(.detail-row:hover > td) {
  background-color: #f5f7fa !important;
}
</style>
