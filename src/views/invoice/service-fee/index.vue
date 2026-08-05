<script lang="ts" setup>
import { ref, reactive } from "vue"
import { ElMessage, ElMessageBox } from "element-plus"
import SearchForm from "@/components/SearchForm/index.vue"
import { tableColumns } from "./config"

defineOptions({
  name: "ServiceFeeInvoiceManagement"
})

// 搜索表单
const searchForm = ref({
  supplier: "",
  billPeriod: "",
  invoiceStatus: ""
})

// 供应商选项
const supplierOptions = [
  { label: "携程", value: "ctrip" },
  { label: "去哪儿", value: "qunar" },
  { label: "飞猪", value: "fliggy" },
  { label: "差旅壹号", value: "chailv" },
  { label: "梓如商务", value: "ziru" }
]

// 发票状态选项
const statusOptions = [
  { label: "全部", value: "" },
  { label: "未开票", value: "未开票" },
  { label: "待核验", value: "待核验" },
  { label: "已核验", value: "已核验" }
]

// 搜索栏配置
const searchFormItems: any[] = [
  { type: "select", label: "供应商", prop: "supplier", options: supplierOptions },
  { type: "date-picker", label: "账期", prop: "billPeriod", dateType: "month" },
  { type: "select", label: "发票状态", prop: "invoiceStatus", options: statusOptions }
]

// 表格数据
const tableData = ref([
  {
    id: 1,
    supplier: "差旅壹号",
    billPeriod: "2026-03",
    batchNo: "SET202603001",
    settlementAgency: "北京分行",
    orderType: "机票",
    serviceFee: 10000.0,
    score: 95,
    discountRate: "100%",
    finalAmount: 10000.0, // 服务费金额 * 折扣率
    invoiceStatus: "未开票"
  },
  {
    id: 2,
    supplier: "差旅壹号",
    billPeriod: "2026-03",
    batchNo: "SET202603001",
    settlementAgency: "北京分行",
    orderType: "酒店",
    serviceFee: 3000.0,
    score: 95,
    discountRate: "100%",
    finalAmount: 3000.0,
    invoiceStatus: "未开票"
  },
  {
    id: 3,
    supplier: "差旅壹号",
    billPeriod: "2026-03",
    batchNo: "SET202603001",
    settlementAgency: "北京分行",
    orderType: "火车票",
    serviceFee: 2000.0,
    score: 95,
    discountRate: "100%",
    finalAmount: 2000.0,
    invoiceStatus: "未开票"
  },
  {
    id: 4,
    supplier: "梓如商务",
    billPeriod: "2026-03",
    batchNo: "SET202603002",
    settlementAgency: "上海分行",
    orderType: "机票",
    serviceFee: 8000.0,
    score: 85,
    discountRate: "90%",
    finalAmount: 7200.0, // 服务费金额 * 折扣率
    invoiceStatus: "已开票"
  },
  {
    id: 5,
    supplier: "梓如商务",
    billPeriod: "2026-03",
    batchNo: "SET202603002",
    settlementAgency: "上海分行",
    orderType: "酒店",
    serviceFee: 3000.0,
    score: 85,
    discountRate: "90%",
    finalAmount: 2700.0,
    invoiceStatus: "已开票"
  },
  {
    id: 6,
    supplier: "梓如商务",
    billPeriod: "2026-03",
    batchNo: "SET202603002",
    settlementAgency: "上海分行",
    orderType: "火车票",
    serviceFee: 1000.0,
    score: 85,
    discountRate: "90%",
    finalAmount: 900.0,
    invoiceStatus: "已开票"
  },
  {
    id: 7,
    supplier: "滴滴",
    billPeriod: "2026-03",
    batchNo: "SET202603003",
    settlementAgency: "深圳分行",
    orderType: "打车",
    serviceFee: 0.0,
    score: 98,
    discountRate: "100%",
    finalAmount: 0.0,
    invoiceStatus: "未开票"
  }
])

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

// 合并单元格逻辑
const objectSpanMethod = ({ rowIndex, columnIndex }: any) => {
  // 需要合并的列：0: 供应商, 1: 结算机构, 2: 账单批次, 3: 账期
  const mergeColumns = [0, 1, 2, 3]

  if (mergeColumns.includes(columnIndex)) {
    const currentBatch = tableData.value[rowIndex].batchNo
    const prevBatch = rowIndex > 0 ? tableData.value[rowIndex - 1].batchNo : null

    if (currentBatch === prevBatch) {
      return {
        rowspan: 0,
        colspan: 0
      }
    }

    let rowspan = 1
    for (let i = rowIndex + 1; i < tableData.value.length; i++) {
      if (tableData.value[i].batchNo === currentBatch) {
        rowspan++
      } else {
        break
      }
    }

    return {
      rowspan,
      colspan: 1
    }
  }
}

const handleSearch = () => {
  ElMessage.success("执行查询")
}

const handleReset = () => {
  searchForm.value = {
    supplier: "",
    billPeriod: "",
    invoiceStatus: ""
  }
}

// 格式化金额
const formatAmount = (amount: number) => {
  return `¥ ${amount.toFixed(2)}`
}

// 获取状态标签类型
const getStatusType = (status: string) => {
  if (status === "已开票") return "success"
  if (status === "开票中") return "warning"
  return "info"
}

// 操作方法
const handleApplyInvoice = (row: any) => {
  ElMessageBox.confirm(`确定为供应商【${row.supplier}】账期【${row.billPeriod}】申请开票吗？`, "申请开票", {
    confirmButtonText: "确定",
    cancelButtonText: "取消",
    type: "info"
  })
    .then(() => {
      ElMessage.success("申请开票已提交")
      row.invoiceStatus = "开票中"
    })
    .catch(() => {
      // 取消操作
    })
}

const handleReInvoice = (row: any) => {
  ElMessageBox.confirm(`确定为供应商【${row.supplier}】账期【${row.billPeriod}】重新开票吗？`, "重新开票", {
    confirmButtonText: "确定",
    cancelButtonText: "取消",
    type: "warning"
  })
    .then(() => {
      ElMessage.success("重新开票申请已提交")
      row.invoiceStatus = "开票中"
    })
    .catch(() => {
      // 取消操作
    })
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
      <el-table :data="tableData" border stripe style="width: 100%" :span-method="objectSpanMethod">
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
              <template v-if="col.slot === 'serviceFee'">
                {{ formatAmount(row.serviceFee) }}
              </template>
              <template v-else-if="col.slot === 'score'">
                <span :class="{ 'text-danger': row.score < 90 }">{{ row.score }} 分</span>
              </template>
              <template v-else-if="col.slot === 'finalAmount'">
                <span class="text-primary font-bold">{{ formatAmount(row.finalAmount) }}</span>
              </template>
              <template v-else-if="col.slot === 'invoiceStatus'">
                <el-tag :type="getStatusType(row.invoiceStatus)">{{ row.invoiceStatus }}</el-tag>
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
        <el-table-column label="操作" min-width="150" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-if="row.invoiceStatus === '未开票'"
              size="small"
              type="primary"
              link
              @click="handleApplyInvoice(row)"
            >
              申请开票
            </el-button>
            <el-button
              v-if="row.invoiceStatus === '已开票'"
              size="small"
              type="warning"
              link
              @click="handleReInvoice(row)"
            >
              重新开票
            </el-button>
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
.text-danger {
  color: var(--el-color-danger);
  font-weight: bold;
}
.text-primary {
  color: var(--el-color-primary);
}
.font-bold {
  font-weight: bold;
}
.pagination-container {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}
</style>
