<script lang="ts" setup>
import { ref, reactive, onMounted } from "vue"
import { ElMessage, ElMessageBox } from "element-plus"
import SearchForm from "@/components/SearchForm/index.vue"
import { tableColumns } from "./config"
import ViewInvoiceDialog from "./components/ViewInvoiceDialog.vue"
import RecheckDialog from "./components/RecheckDialog.vue"
import EditDialog from "./components/EditDialog.vue"

defineOptions({
  name: "OrderInvoiceManagement"
})

// 表单搜索条件
const searchForm = ref({
  orderNo: "",
  subOrderNo: "",
  travelAppNo: "",
  employeeName: "",
  invoiceNo: "",
  supplier: "",
  invoiceDate: "",
  reconciliationStatus: "账单异常"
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

const activeOrderType = ref<"flight" | "train" | "hotel" | "taxi">("flight")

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
    reconciliationStatus: "账单异常",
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
    reconciliationStatus: "账单异常",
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
  let filteredData = originalTableData.filter((item) => item.orderType === orderTypeText)

  if (status) filteredData = filteredData.filter((item) => item.reconciliationStatus === status)

  tableData.value = filteredData
}

const handleReset = () => {
  searchForm.value = {
    orderNo: "",
    subOrderNo: "",
    travelAppNo: "",
    employeeName: "",
    invoiceNo: "",
    supplier: "",
    invoiceDate: "",
    reconciliationStatus: "账单异常"
  }
  handleSearch()
}

onMounted(() => {
  handleSearch()
})

// 获取状态标签类型
const getStatusType = (status: string) => {
  if (status === "对账完成") return "success"
  return "danger"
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
    case "checkStatus":
      return row.reconciliationStatus || row.invoiceStatus || row.billStatus || ""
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
  viewInvoiceDialogRef.value?.open(row)
}

const handleRecheck = (row: any) => {
  recheckDialogRef.value?.open(row)
}

const handleEdit = (row: any) => {
  editDialogRef.value?.open(row)
}

const handleRemove = (row: any) => {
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
      <SearchForm v-model="searchForm" :form-items="searchFormItems" @search="handleSearch" @reset="handleReset" />
    </el-card>

    <!-- 数据表格 -->
    <el-card shadow="never">
      <el-tabs v-model="activeOrderType" class="mb-4" @tab-change="handleSearch">
        <el-tab-pane label="飞机" name="flight" />
        <el-tab-pane label="火车" name="train" />
        <el-tab-pane label="酒店" name="hotel" />
        <el-tab-pane label="打车" name="taxi" />
      </el-tabs>

      <el-table :data="tableData" border stripe style="width: 100%">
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
              <template v-if="col.slot === 'reconciliationStatus'">
                <el-tag :type="getStatusType(row.reconciliationStatus)">{{ row.reconciliationStatus }}</el-tag>
              </template>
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
        <el-table-column label="操作" width="200" fixed="right" align="center">
          <template #default="{ row }">
            <el-button size="small" type="primary" link @click="handleView(row)">查看</el-button>
            <el-button size="small" type="warning" link @click="handleEdit(row)">修改</el-button>
            <el-button size="small" type="danger" link @click="handleRemove(row)">移除</el-button>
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
