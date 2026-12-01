<script lang="ts" setup>
import { computed, ref, reactive, onMounted } from "vue"
import { ElMessage, ElMessageBox } from "element-plus"
import { settlementParties } from "@/api/railway/settlement-parties"
import SearchForm from "@/components/SearchForm/index.vue"
import { tableColumns, trainInvoiceRecipientCities } from "./config"
import ViewInvoiceDialog from "./components/ViewInvoiceDialog.vue"
import RecheckDialog from "./components/RecheckDialog.vue"
import EditDialog from "./components/EditDialog.vue"

const { trainOnly = false } = defineProps<{ trainOnly?: boolean }>()

defineOptions({
  name: "OrderInvoiceManagement"
})

const current = new Date()
current.setMonth(current.getMonth() - 1, 15)
const defaultPeriod = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}`
const isBank = computed(() => trainOnly && searchForm.value.settlementParty === "邮储银行")
const bankConfirmed = reactive<Record<string, boolean>>({})
const bankKey = computed(() => `${searchForm.value.settlementParty}/${searchForm.value.period}`)
const bankPeriodRows = computed(() =>
  trainDemoRows.filter((row) => row.instName === "邮储银行" && row.accStatDate === searchForm.value.period)
)
const canConfirmBank = computed(
  () =>
    isBank.value &&
    bankPeriodRows.value.length > 0 &&
    !bankPeriodRows.value.some((row) => ["对账异常", "账单异常"].includes(row.reconciliationStatus)) &&
    !bankConfirmed[bankKey.value]
)
function bankAction(step: number) {
  if (!isBank.value || !searchForm.value.period || !bankPeriodRows.value.length) return
  if (step === 3) {
    if (!canConfirmBank.value) return
    bankConfirmed[bankKey.value] = true
  }
  ElMessage.success(["", "演示：银行订单已推送", "演示：银行对账结果已拉取", "演示：数据已确认"][step])
}
// 表单搜索条件
const searchForm = ref({
  settlementParty: "湖北邮政",
  period: defaultPeriod,
  orderNo: "",
  subOrderNo: "",
  travelAppNo: "",
  employeeName: "",
  invoiceNo: "",
  supplier: "",
  invoiceDate: "",
  reconciliationStatus: trainOnly ? "" : "账单异常"
})

// 供应商选项
const supplierOptions = [
  { label: "差壹", value: "chaiyi" },
  { label: "梓如", value: "ziru" }
]

// 对账状态选项
const statusOptions = [
  { label: "全部", value: "" },
  { label: "对账中", value: "对账中" },
  { label: "对账完成", value: "对账完成" },
  { label: "对账异常", value: "对账异常" }
]

const activeOrderType = ref<"flight" | "train" | "hotel" | "taxi">(trainOnly ? "train" : "flight")

const orderTypeTextMap: Record<"flight" | "train" | "hotel" | "taxi", string> = {
  flight: "机票",
  train: "火车票",
  hotel: "酒店",
  taxi: "打车"
}

// 搜索栏配置
const searchFormItems: any[] = [
  { type: "input", label: "订单号", prop: "orderNo" },
  { type: "input", label: "出差申请单号", prop: "travelAppNo" },
  { type: "input", label: "员工姓名", prop: "employeeName" },
  { type: "input", label: "发票号", prop: "invoiceNo" },
  { type: "select", label: "供应商", prop: "supplier", options: supplierOptions },
  { type: "date-picker", label: "开票日期", prop: "invoiceDate", dateType: "date" },
  { type: "select", label: "对账状态", prop: "reconciliationStatus", options: statusOptions }
]

// 表格数据
const originalTableData = [
  {
    orderNo: "ORD20260301002",
    subOrderNo: "SUB20260301002-1",
    travelAppNo: "TA20260301001",
    batchNo: "SET202603001",
    employee: "张三",
    orderType: "机票",
    instName: "邮政总部",
    orderAmount: 850.0,
    invoiceAmount: 500.0,
    reconciliationStatus: trainOnly ? "" : "账单异常",
    invoiceDate: "2026-03-05",
    orderCreateTime: "2026-03-01 09:12:34",
    outOrderId: "SPORDER20260301001",
    supplier: "差壹",
    channelName: "差壹",
    // 模拟发票详情数据 - 多张发票
    invoices: [
      {
        invoiceNo: "INV202603001001",
        buyerName: "某某集团有限公司",
        buyerTaxNo: "91110000XXXXXXXXXX",
        invoiceType: "增值税电子普通发票",
        invoiceCode: "011112222333",
        billingDate: "2026-03-05 10:20:30",
        invoiceAmount: 500.0
      }
    ]
  },
  {
    orderNo: "ORD20260301002",
    subOrderNo: "SUB20260301002-2",
    travelAppNo: "TA20260301001",
    batchNo: "SET202603001",
    employee: "张三",
    orderType: "机票",
    instName: "邮政总部",
    orderAmount: 850.0,
    invoiceAmount: 350.0,
    reconciliationStatus: "对账异常",
    invoiceDate: "2026-03-05",
    orderCreateTime: "2026-03-01 09:15:12",
    outOrderId: "SPORDER20260301002",
    supplier: "差壹",
    channelName: "差壹",
    // 模拟发票详情数据 - 多张发票
    invoices: [
      {
        invoiceNo: "INV202603001002",
        buyerName: "某某集团有限公司",
        buyerTaxNo: "91110000XXXXXXXXXX",
        invoiceType: "增值税电子普通发票",
        invoiceCode: "011112222334",
        billingDate: "2026-03-05 11:30:00",
        invoiceAmount: 350.0
      }
    ]
  },
  {
    orderNo: "ORD20260301003",
    subOrderNo: "SUB20260301003-1",
    travelAppNo: "TA20260301002",
    batchNo: "SET202603002",
    employee: "李四",
    orderType: "酒店",
    instName: "湖北邮政",
    orderAmount: 350.0,
    invoiceAmount: 320.0,
    reconciliationStatus: "对账异常",
    invoiceDate: "2026-03-06",
    orderCreateTime: "2026-03-02 14:20:00",
    outOrderId: "SPORDER20260302001",
    supplier: "梓如",
    channelName: "梓如",
    // 模拟发票详情数据 - 单张发票
    invoices: [
      {
        invoiceNo: "INV202603001002",
        buyerName: "某某集团有限公司",
        buyerTaxNo: "91110000XXXXXXXXXX",
        invoiceType: "增值税电子普通发票",
        invoiceCode: "011112222334",
        billingDate: "2026-03-06 14:15:00",
        invoiceAmount: 320.0
      }
    ]
  },
  {
    orderNo: "ORD20260301005",
    travelAppNo: "TA20260301003",
    batchNo: "SET202603003",
    employee: "王五",
    orderType: "火车票",
    instName: "湖北邮政",
    orderAmount: 1400.0,
    invoiceAmount: 1400.0,
    reconciliationStatus: "对账完成",
    invoiceDate: "2026-03-07",
    orderCreateTime: "2026-03-03 08:05:10",
    outOrderId: "SPORDER20260303001",
    supplier: "梓如",
    channelName: "梓如",
    // 模拟发票详情数据 - 单张发票
    invoices: [
      {
        invoiceNo: "INV202603001003",
        buyerName: "某某集团有限公司",
        buyerTaxNo: "91110000XXXXXXXXXX",
        invoiceType: "增值税专用发票",
        invoiceCode: "011112222335",
        billingDate: "2026-03-07 09:30:45",
        invoiceAmount: 1400.0
      }
    ]
  },
  {
    orderNo: "TAXI20260301001",
    subOrderNo: "TAXI20260301001-1",
    travelAppNo: "TA20260301005",
    batchNo: "SET202603003",
    employee: "孙七",
    orderType: "打车",
    instName: "邮政总部",
    orderAmount: 45.0,
    invoiceAmount: 45.0,
    reconciliationStatus: "对账完成",
    invoiceDate: "2026-03-10",
    orderCreateTime: "2026-03-10 10:50:00",
    outOrderId: "SPORDER20260310001",
    supplier: "梓如",
    channelName: "梓如",
    invoices: [
      {
        invoiceNo: "INV202603010001",
        buyerName: "某某集团有限公司",
        buyerTaxNo: "91110000XXXXXXXXXX",
        invoiceType: "增值税电子普通发票",
        invoiceCode: "011112222444",
        billingDate: "2026-03-10 11:00:00",
        invoiceAmount: 45.0
      }
    ]
  },
  {
    orderNo: "TAXI20260302002",
    subOrderNo: "TAXI20260302002-1",
    travelAppNo: "TA20260302001",
    batchNo: "SET202603004",
    employee: "周八",
    orderType: "打车",
    instName: "湖北邮政",
    orderAmount: 32.5,
    invoiceAmount: 32.5,
    reconciliationStatus: trainOnly ? "" : "账单异常",
    invoiceDate: "2026-03-11",
    orderCreateTime: "2026-03-11 09:15:20",
    outOrderId: "SPORDER20260311001",
    supplier: "差壹",
    channelName: "差壹",
    invoices: [
      {
        invoiceNo: "INV202603010002",
        buyerName: "某某集团有限公司",
        buyerTaxNo: "91110000XXXXXXXXXX",
        invoiceType: "增值税电子普通发票",
        invoiceCode: "011112222445",
        billingDate: "2026-03-11 09:20:00",
        invoiceAmount: 32.5
      }
    ]
  },
  {
    orderNo: "TAXI20260303003",
    subOrderNo: "TAXI20260303003-1",
    travelAppNo: "TA20260303001",
    batchNo: "SET202603005",
    employee: "赵六",
    orderType: "打车",
    instName: "邮政总部",
    orderAmount: 88.0,
    invoiceAmount: 88.0,
    reconciliationStatus: "对账中",
    invoiceDate: "2026-03-12",
    orderCreateTime: "2026-03-12 18:30:45",
    outOrderId: "SPORDER20260312001",
    supplier: "梓如",
    channelName: "梓如",
    invoices: [
      {
        invoiceNo: "INV202603010003",
        buyerName: "某某集团有限公司",
        buyerTaxNo: "91110000XXXXXXXXXX",
        invoiceType: "增值税电子普通发票",
        invoiceCode: "011112222446",
        billingDate: "2026-03-12 18:40:00",
        invoiceAmount: 88.0
      }
    ]
  }
]

const trainDemoRows = settlementParties.flatMap((party, partyIndex) =>
  Array.from({ length: 12 }, (_, index) => {
    const id = `${partyIndex + 1}${String(index + 1).padStart(3, "0")}`
    const amount = 128 + index * 35
    const invoiceNo = `DEMO-INV-${id}`
    const cities = trainInvoiceRecipientCities[party]
    const cityIndex = cities ? (index + Math.floor(index / 3)) % cities.length : 0
    const recipient = cities ? `${cities[cityIndex]}邮政` : party
    const recipientTaxNo = `DEMO-TAX-${partyIndex + 1}-${cityIndex + 1}`
    const status = ["对账异常", "对账完成", "对账中"][index % 3]
    return {
      orderNo: `TRAIN-${id}`,
      subOrderNo: `TRAIN-${id}-1`,
      travelAppNo: `TA-${id}`,
      travelId: `TA-${id}`,
      batchNo: `BATCH-${id}`,
      employee: ["张三", "李四", "王五"][index % 3],
      orderType: "火车票",
      instName: party,
      orderAmount: amount,
      invoiceAmount: index % 3 === 0 ? amount - 10 : amount,
      reconciliationStatus: status,
      invoiceDate: `${defaultPeriod}-${String(index + 1).padStart(2, "0")}`,
      orderCreateTime: `${defaultPeriod}-01 09:00:00`,
      outOrderId: `12306-${id}`,
      supplier: "12306",
      channelName: "12306",
      taxpayername: recipient,
      taxpayerId: recipientTaxNo,
      checkStatus: status,
      accStatDate: defaultPeriod,
      invoices: [
        {
          invoiceNo,
          buyerName: recipient,
          buyerTaxNo: recipientTaxNo,
          invoiceType: "铁路电子客票",
          invoiceCode: "",
          billingDate: `${defaultPeriod}-01 10:00:00`,
          invoiceAmount: index % 3 === 0 ? amount - 10 : amount
        }
      ]
    }
  })
)
const visibleRows = computed(() =>
  trainOnly
    ? tableData.value.slice(
        (paginationData.currentPage - 1) * paginationData.pageSize,
        paginationData.currentPage * paginationData.pageSize
      )
    : tableData.value
)
const tableData = ref([...originalTableData])

// Pagination
const paginationData = reactive({
  total: originalTableData.length,
  currentPage: 1,
  pageSize: 10
})

const handleSizeChange = (val: number) => {
  paginationData.pageSize = val
  // 触发请求
}

const handleCurrentChange = (val: number) => {
  paginationData.currentPage = val
  // 触发请求
}

const handleSearch = () => {
  // ElMessage.success("执行查询")
  // 根据状态过滤表格数据
  const status = searchForm.value.reconciliationStatus
  const orderTypeText = orderTypeTextMap[activeOrderType.value]
  let filteredData = (trainOnly ? trainDemoRows : originalTableData).filter((item) => item.orderType === orderTypeText)
  if (trainOnly) {
    filteredData = filteredData.filter(
      (item) =>
        item.instName === searchForm.value.settlementParty && item.invoiceDate.startsWith(searchForm.value.period)
    )
    if (searchForm.value.orderNo)
      filteredData = filteredData.filter((item) => item.orderNo.includes(searchForm.value.orderNo))
    if (searchForm.value.employeeName)
      filteredData = filteredData.filter((item) => item.employee.includes(searchForm.value.employeeName))
    if (searchForm.value.invoiceNo)
      filteredData = filteredData.filter((item) =>
        item.invoices.some((invoice) => invoice.invoiceNo.includes(searchForm.value.invoiceNo))
      )
    if (searchForm.value.travelAppNo)
      filteredData = filteredData.filter((item) => item.travelAppNo.includes(searchForm.value.travelAppNo))
    if (searchForm.value.invoiceDate)
      filteredData = filteredData.filter((item) => item.invoiceDate === searchForm.value.invoiceDate)
  }

  if (status) filteredData = filteredData.filter((item) => item.reconciliationStatus === status)

  tableData.value = filteredData
  paginationData.total = filteredData.length
  paginationData.currentPage = 1
}

const handleReset = () => {
  searchForm.value = {
    settlementParty: "湖北邮政",
    period: defaultPeriod,
    orderNo: "",
    subOrderNo: "",
    travelAppNo: "",
    employeeName: "",
    invoiceNo: "",
    supplier: "",
    invoiceDate: "",
    reconciliationStatus: trainOnly ? "" : "账单异常"
  }
  handleSearch()
}

onMounted(() => {
  handleSearch()
})

// 获取状态标签类型
const getStatusType = (status: string) => {
  if (status === "对账完成") return "success"
  if (status === "对账中") return "warning"
  return status.includes("异常") ? "danger" : "info"
}

const getSlotValue = (row: any, col: any) => {
  switch (col.slot) {
    case "instName":
      return row.instName || ""
    case "createDate":
      return row.orderTime || row.orderCreateTime || row.createDate || ""
    case "createTicketId":
      return row.employee || row.createTicketId || ""
    case "employeeInfoList":
      return row.employee || row.employeeInfoList || ""
    case "dateTime":
      return row.invoiceDate || ""
    default:
      return row[col.prop] ?? ""
  }
}

// 合并列逻辑已被移除
// const objectSpanMethod = ...

// ================= 弹窗逻辑 =================
const viewInvoiceDialogRef = ref<InstanceType<typeof ViewInvoiceDialog> | null>(null)
const recheckDialogRef = ref<InstanceType<typeof RecheckDialog> | null>(null)
const editDialogRef = ref<InstanceType<typeof EditDialog> | null>(null)

const handleView = (row: any) => {
  if (isBank.value) return
  viewInvoiceDialogRef.value?.open(row)
}

const canChangeRow = (row: any) => !isBank.value && ["对账异常", "账单异常"].includes(row.reconciliationStatus)

const handleEdit = (row: any) => {
  if (!canChangeRow(row)) return
  editDialogRef.value?.open(row)
}

const handleRemove = (row: any) => {
  if (!canChangeRow(row)) return
  ElMessageBox.confirm(`确定要删除订单【${row.orderNo}】吗？`, "确认删除", {
    confirmButtonText: "确定",
    cancelButtonText: "取消",
    type: "warning"
  })
    .then(() => {
      const index = tableData.value.findIndex((item) => item.orderNo === row.orderNo)
      if (index > -1) {
        tableData.value.splice(index, 1)
      }
      ElMessage.success("已删除")
    })
    .catch(() => {})
}
</script>

<template>
  <div class="app-container">
    <!-- 搜索表单 -->
    <el-card shadow="never" class="search-wrapper">
      <el-form v-if="trainOnly" inline @submit.prevent="handleSearch">
        <el-form-item label="结算方"
          ><el-select v-model="searchForm.settlementParty" style="width: 180px" @change="handleSearch"
            ><el-option v-for="party in settlementParties" :key="party" :label="party" :value="party" /></el-select
        ></el-form-item>
        <el-form-item label="账期"
          ><el-date-picker
            v-model="searchForm.period"
            type="month"
            value-format="YYYY-MM"
            format="YYYY-MM"
            :clearable="false"
            @change="handleSearch"
        /></el-form-item>
        <el-form-item label="订单号"><el-input v-model="searchForm.orderNo" clearable /></el-form-item>
        <el-form-item label="员工姓名"><el-input v-model="searchForm.employeeName" clearable /></el-form-item>
        <el-form-item label="发票号"><el-input v-model="searchForm.invoiceNo" clearable /></el-form-item>
        <el-form-item label="对账状态"
          ><el-select v-model="searchForm.reconciliationStatus" clearable style="width: 160px"
            ><el-option
              v-for="option in statusOptions"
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

      <div v-if="trainOnly" class="table-toolbar">
        <template v-if="isBank">
          <el-button type="primary" :disabled="!bankPeriodRows.length" @click="bankAction(1)">推送银行订单</el-button>
          <el-button :disabled="!bankPeriodRows.length" @click="bankAction(2)">拉取银行对账结果</el-button>
          <el-button :disabled="!canConfirmBank" @click="bankAction(3)">数据确认</el-button>
        </template>
        <el-tag type="warning">演示数据</el-tag>
      </div>
      <el-table :data="visibleRows" border stripe style="width: 100%">
        <template v-for="col in tableColumns" :key="col.prop">
          <el-table-column
            v-if="col.slot"
            :prop="col.prop"
            :label="col.label"
            :width="col.width"
            :min-width="col.minWidth"
            :align="col.align"
          >
            <template #default="{ row }">
              <el-tag
                v-if="trainOnly && col.slot === 'checkStatus' && row.checkStatus"
                :type="getStatusType(row.checkStatus)"
              >
                {{ row.checkStatus }}
              </el-tag>
              <template v-else>
                {{ getSlotValue(row, col) }}
              </template>
            </template>
          </el-table-column>
          <el-table-column
            v-else
            :prop="col.prop"
            :label="col.label"
            :width="col.width"
            :min-width="col.minWidth"
            :align="col.align"
          />
        </template>
        <el-table-column v-if="!isBank" label="操作" width="130" fixed="right" align="center">
          <template #default="{ row }">
            <el-button v-if="!canChangeRow(row)" size="small" type="primary" link @click="handleView(row)"
              >查看</el-button
            >
            <el-button v-if="canChangeRow(row)" size="small" type="warning" link @click="handleEdit(row)"
              >修改</el-button
            >
            <el-button v-if="canChangeRow(row)" size="small" type="danger" link @click="handleRemove(row)"
              >删除</el-button
            >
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

    <!-- 详情弹窗 -->
    <ViewInvoiceDialog ref="viewInvoiceDialogRef" />

    <!-- 重新核对弹窗 -->
    <RecheckDialog ref="recheckDialogRef" />

    <!-- 修改弹窗 -->
    <EditDialog ref="editDialogRef" />
  </div>
</template>

<style lang="scss" scoped>
.app-container {
  padding: 20px;
}
.search-wrapper {
  margin-bottom: 20px;
  :deep(.el-card__body) {
    padding-bottom: 2px;
  }
}
.pagination-container {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}
.table-toolbar {
  margin-bottom: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
}
</style>
