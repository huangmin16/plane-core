<script lang="ts" setup>
import { ref, reactive, onMounted } from "vue"
import { useRouter } from "vue-router"
import { ElMessage, ElMessageBox } from "element-plus"
import { Printer } from "@element-plus/icons-vue"
import SearchForm from "@/components/SearchForm/index.vue"
import { tableColumns } from "./config"

defineOptions({
  name: "SettlementBatchManagement"
})

const router = useRouter()

// 搜索表单
const searchForm = ref({
  batchNo: "",
  supplier: "",
  billPeriod: "",
  status: ""
})

// 供应商选项
const supplierOptions = [
  { label: "差壹", value: "chaiyi" },
  { label: "梓如", value: "ziru" }
]

// 状态选项
const statusOptions = [
  { label: "全部", value: "" },
  { label: "待结算", value: "待结算" },
  { label: "结算中", value: "结算中" },
  { label: "已结算", value: "已结算" }
]

// 搜索栏配置
const searchFormItems: any[] = [
  { type: "input", label: "批次号", prop: "batchNo" },
  { type: "select", label: "供应商", prop: "supplier", options: supplierOptions },
  { type: "date-picker", label: "账期", prop: "billPeriod", dateType: "month" },
  { type: "select", label: "状态", prop: "status", options: statusOptions }
]

// 表格数据
const originalTableData = [
  {
    batchNo: "SET202603001",
    billDate: "2026-03",
    supplier: "差壹",
    settlementAgency: "北京分行",
    orderType: "机票",
    status: "待结算",
    orderCount: 450,
    invoiceDiscrepancy: 0,
    billDiscrepancy: 0,
    discrepancyCount: 0,
    reconciliationStatus: "对账完成",
    invoiceStatus: "未开票",
    serviceFeeInvoiceStatus: "未开票",
    groupConfirmStatus: "未确认",
    reconciliationDeadline: "2026-04-15",
    paymentStatus: "未付款"
  },
  {
    batchNo: "SET202603002",
    billDate: "2026-03",
    supplier: "梓如",
    settlementAgency: "上海分行",
    orderType: "酒店",
    status: "结算中",
    orderCount: 320,
    invoiceDiscrepancy: 0,
    billDiscrepancy: 0,
    discrepancyCount: 0,
    reconciliationStatus: "对账完成",
    invoiceStatus: "已开票",
    serviceFeeInvoiceStatus: "待核验",
    groupConfirmStatus: "未确认",
    reconciliationDeadline: "2026-04-10",
    paymentStatus: "已付款"
  },
  {
    batchNo: "SET202602001",
    billDate: "2026-02",
    supplier: "差壹",
    settlementAgency: "广州分行",
    orderType: "火车票",
    status: "已结算",
    orderCount: 280,
    invoiceDiscrepancy: 5,
    billDiscrepancy: 2,
    discrepancyCount: 7,
    reconciliationStatus: "对账中",
    invoiceStatus: "未开票",
    serviceFeeInvoiceStatus: "已核验",
    groupConfirmStatus: "已确认",
    reconciliationDeadline: "2026-03-20",
    paymentStatus: "未付款"
  },
  {
    batchNo: "SET202603003",
    billDate: "2026-03",
    supplier: "梓如",
    settlementAgency: "深圳分行",
    orderType: "打车",
    status: "待结算",
    orderCount: 150,
    invoiceDiscrepancy: 0,
    billDiscrepancy: 0,
    discrepancyCount: 0,
    reconciliationStatus: "对账完成",
    invoiceStatus: "未开票",
    serviceFeeInvoiceStatus: "未开票",
    groupConfirmStatus: "未确认",
    reconciliationDeadline: "2026-04-20",
    paymentStatus: "未付款"
  }
]

const tableData = ref([...originalTableData])

// Pagination
const paginationData = reactive({
  total: tableData.value.length,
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
  let filteredData = [...originalTableData]

  if (searchForm.value.batchNo) {
    filteredData = filteredData.filter((item) => item.batchNo.includes(searchForm.value.batchNo))
  }
  if (searchForm.value.supplier) {
    filteredData = filteredData.filter((item) => item.supplier === searchForm.value.supplier)
  }
  if (searchForm.value.billPeriod) {
    filteredData = filteredData.filter((item) => item.billDate === searchForm.value.billPeriod)
  }
  if (searchForm.value.status) {
    filteredData = filteredData.filter((item) => item.status === searchForm.value.status)
  }

  tableData.value = filteredData
  paginationData.total = filteredData.length
}

const handlePrint = () => {
  const printWindow = window.open("", "_blank")
  if (!printWindow) {
    ElMessage.error("无法打开打印窗口，请检查浏览器设置")
    return
  }

  const headers = tableColumns.map((col) => `<th>${col.label}</th>`).join("")
  const rows = tableData.value
    .map((row) => {
      const cells = tableColumns
        .map((col) => {
          const value = (row as any)[col.prop]
          if (col.prop === "reconciliationStatus") {
            const status = value || "-"
            const type = status === "对账完成" ? "tag-success" : status === "对账中" ? "tag-warning" : "tag-danger"
            return `<td><span class="${type}">${status}</span></td>`
          }
          return `<td>${value !== undefined && value !== "" ? value : "-"}</td>`
        })
        .join("")
      return `<tr>${cells}</tr>`
    })
    .join("")

  const printContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>结算批次列表</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; font-size: 14px; padding: 20px; }
    .print-header { text-align: center; margin-bottom: 20px; }
    .print-header h1 { font-size: 24px; margin-bottom: 10px; }
    .print-header p { color: #666; }
    .print-info { margin-bottom: 20px; padding: 10px; background: #f5f5f5; border-radius: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    th, td { border: 1px solid #ddd; padding: 8px 12px; text-align: center; }
    th { background: #f5f7fa; font-weight: 600; }
    .tag-success { color: #67c23a; background: #f0f9eb; padding: 2px 8px; border-radius: 4px; display: inline-block; }
    .tag-warning { color: #e6a23c; background: #fdf6ec; padding: 2px 8px; border-radius: 4px; display: inline-block; }
    .tag-danger { color: #f56c6c; background: #fef0f0; padding: 2px 8px; border-radius: 4px; display: inline-block; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="print-header">
    <h1>结算批次列表</h1>
    <p>打印时间: ${new Date().toLocaleString()}</p>
  </div>
  <div class="print-info">
    <p><strong>筛选批次数：</strong>${tableData.value.length} 笔</p>
  </div>
  <table>
    <thead>
      <tr>${headers}</tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`

  printWindow.document.write(printContent)
  printWindow.document.close()
  printWindow.onload = () => {
    setTimeout(() => {
      printWindow.print()
    }, 500)
  }
}

const handleReset = () => {
  searchForm.value = {
    batchNo: "",
    supplier: "",
    billPeriod: "",
    status: ""
  }
  handleSearch()
}

const handleViewOrders = (row: any) => {
  router.push({
    path: "/reconciliation/query",
    query: {
      batchNo: row.batchNo
    }
  })
}

const handleReReconcile = (row: any) => {
  ElMessageBox.confirm(`确定要重新对账【${row.batchNo}】吗？`, "警告", {
    confirmButtonText: "确定",
    cancelButtonText: "取消",
    type: "warning"
  })
    .then(() => {
      ElMessage.success("重新对账已发起")
    })
    .catch(() => {})
}

const handleApplyInvoice = (row: any) => {
  ElMessage.success(`申请开票: ${row.batchNo}`)
  row.invoiceStatus = "已开票" // 模拟开票成功
}

const handleSubmit = (row: any) => {
  ElMessage.success(`提交成功: ${row.batchNo}`)
}

onMounted(() => {
  handleSearch()
})
</script>

<template>
  <div class="app-container">
    <!-- 搜索表单 -->
    <el-card shadow="never" class="search-wrapper">
      <SearchForm v-model="searchForm" :form-items="searchFormItems" @search="handleSearch" @reset="handleReset" />
    </el-card>

    <!-- 数据表格 -->
    <el-card shadow="never">
      <div class="table-toolbar" style="margin-bottom: 16px">
        <el-button type="primary" :icon="Printer" @click="handlePrint">打印</el-button>
      </div>
      <el-table :data="tableData" border stripe style="width: 100%">
        <template v-for="col in tableColumns" :key="col.prop">
          <el-table-column
            v-if="col.slot"
            :prop="col.prop"
            :label="col.label"
            :width="col.width"
            :min-width="(col as any).minWidth"
            :align="col.align"
          >
            <template #default="{ row }">
              <template v-if="col.slot === 'batchNo'">
                <el-link type="primary" @click="handleViewOrders(row)">{{ row.batchNo }}</el-link>
              </template>
              <template v-else-if="col.slot === 'discrepancyCount'">
                <el-tag :type="row.discrepancyCount > 0 ? 'danger' : 'success'">{{ row.discrepancyCount }}</el-tag>
              </template>
              <template v-else-if="col.slot === 'reconciliationStatus'">
                <el-tag :type="row.reconciliationStatus === '对账完成' ? 'success' : 'warning'">{{
                  row.reconciliationStatus
                }}</el-tag>
              </template>
              <template v-else-if="col.slot === 'invoiceStatus'">
                <el-tag :type="row.invoiceStatus === '已开票' ? 'success' : 'info'">{{ row.invoiceStatus }}</el-tag>
              </template>
              <template v-else-if="col.slot === 'serviceFeeInvoiceStatus'">
                <template v-if="row.orderType !== '打车'">
                  <el-tag
                    :type="
                      row.serviceFeeInvoiceStatus === '已核验'
                        ? 'success'
                        : row.serviceFeeInvoiceStatus === '待核验'
                          ? 'warning'
                          : 'info'
                    "
                  >
                    {{ row.serviceFeeInvoiceStatus }}
                  </el-tag>
                </template>
                <template v-else> - </template>
              </template>
              <template v-else-if="col.slot === 'groupConfirmStatus'">
                <el-tag :type="row.groupConfirmStatus === '已确认' ? 'success' : 'info'">
                  {{ row.groupConfirmStatus }}
                </el-tag>
              </template>
              <template v-else-if="col.slot === 'paymentStatus'">
                <el-tag
                  :type="
                    row.paymentStatus === '已付款' ? 'success' : row.paymentStatus === '付款中' ? 'warning' : 'info'
                  "
                  >{{ row.paymentStatus }}</el-tag
                >
              </template>
            </template>
          </el-table-column>
          <el-table-column
            v-else
            :prop="col.prop"
            :label="col.label"
            :width="col.width"
            :min-width="(col as any).minWidth"
            :align="col.align"
          />
        </template>
        <el-table-column label="操作" min-width="280" fixed="right" align="center">
          <template #default="{ row }">
            <el-button size="small" type="primary" link @click="handleViewOrders(row)">查看批次订单</el-button>
            <el-button
              v-if="row.reconciliationStatus === '对账完成' && row.discrepancyCount > 0"
              size="small"
              type="warning"
              link
              @click="handleReReconcile(row)"
            >
              重新对账
            </el-button>
            <el-button
              v-if="
                row.reconciliationStatus === '对账完成' && row.discrepancyCount === 0 && row.invoiceStatus === '未开票'
              "
              size="small"
              type="success"
              link
              @click="handleApplyInvoice(row)"
            >
              申请开票
            </el-button>
            <el-button
              v-if="row.invoiceStatus === '已开票'"
              size="small"
              type="primary"
              link
              @click="handleSubmit(row)"
            >
              提交
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页组件 -->
      <div class="pagination-container" style="margin-top: 16px; display: flex; justify-content: flex-end">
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
</style>
