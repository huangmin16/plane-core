<script lang="ts" setup>
import { ref, reactive, computed } from "vue"
import SearchForm from "@/components/SearchForm/index.vue"
import OrgSelectV2 from "@/components/OrgSelectV2/index.vue"

defineOptions({
  name: "SupplierOverview"
})

// 搜索表单
const searchForm = ref({
  organization: "",
  month: ""
})

const orgOptions = [
  { label: "全部", value: "" },
  { label: "集团总部（总部财务共享中心-超长名称示例）", value: "集团总部" },
  { label: "北京分公司（华北区域总部-超长名称示例）", value: "北京分公司" },
  { label: "上海分公司（华东区域总部-超长名称示例）", value: "上海分公司" },
  { label: "广州分公司（华南区域总部-超长名称示例）", value: "广州分公司" },
  { label: "深圳分公司（华南分支-超长名称示例）", value: "深圳分公司" }
]

// 搜索栏配置
const searchFormItems: any[] = [
  {
    type: "component",
    label: "所属机构",
    prop: "organization",
    component: OrgSelectV2,
    componentProps: {
      options: orgOptions,
      placeholder: "请选择机构",
      width: "260px"
    }
  },
  { type: "date-picker", label: "月份", prop: "month", dateType: "month" }
]

// 模拟各个机构下供应商的打分数据
// 结构: 机构 -> { 供应商名称: { totalDeduction: number } }
const rawData = [
  {
    organization: "集团总部",
    batchNo: "SET202603001",
    billDate: "2026-03-01",
    orderCount: 150,
    suppliers: {
      差旅壹号: { deduction: 2.5 },
      梓如商旅: { deduction: 5.0 }
    }
  },
  {
    organization: "北京分公司",
    batchNo: "SET202603002",
    billDate: "2026-03-05",
    orderCount: 320,
    suppliers: {
      差旅壹号: { deduction: 1.0 },
      梓如商旅: { deduction: 3.5 }
    }
  },
  {
    organization: "上海分公司",
    batchNo: "SET202603003",
    billDate: "2026-03-08",
    orderCount: 210,
    suppliers: {
      差旅壹号: { deduction: 0.5 },
      梓如商旅: { deduction: 2.0 }
    }
  },
  {
    organization: "广州分公司",
    batchNo: "SET202603004",
    billDate: "2026-03-12",
    orderCount: 180,
    suppliers: {
      差旅壹号: { deduction: 3.0 },
      梓如商旅: { deduction: 4.5 }
    }
  }
]

// 满分基准
const MAX_SCORE = 100

const suppliers = ["梓如商旅", "差旅壹号"] as const
type SupplierName = (typeof suppliers)[number]

const clampScore = (score: number) => Math.max(0, Math.min(MAX_SCORE, score))

// 动态计算表格数据，将扣分转换为得分
const tableData = computed(() => {
  return rawData.flatMap((item) => {
    return suppliers.map((supplierName) => {
      const deduction = item.suppliers[supplierName]?.deduction || 0
      return {
        organization: item.organization,
        batchNo: item.batchNo,
        billDate: item.billDate,
        orderCount: item.orderCount,
        supplierName,
        score: clampScore(MAX_SCORE - deduction)
      }
    })
  })
})

const avgSupplierScore = (supplierName: SupplierName) =>
  computed(() => {
    const rows = tableData.value.filter((row) => row.supplierName === supplierName)
    if (rows.length === 0) return "0.00"
    const total = rows.reduce((sum, row) => sum + row.score, 0)
    return (total / rows.length).toFixed(2)
  })

const avgChailvScore = avgSupplierScore("差旅壹号")

const avgZiruScore = avgSupplierScore("梓如商旅")

const totalRows = computed(() => tableData.value.length)

const spanMethod = ({ rowIndex, columnIndex }: any) => {
  if (columnIndex !== 0 && columnIndex !== 1) return

  const current = tableData.value[rowIndex]
  if (!current) return

  const key = `${current.organization}__${current.billDate}`
  const prev = tableData.value[rowIndex - 1]
  if (prev && `${prev.organization}__${prev.billDate}` === key) {
    return { rowspan: 0, colspan: 0 }
  }

  let rowspan = 1
  for (let i = rowIndex + 1; i < tableData.value.length; i++) {
    const next = tableData.value[i]
    if (!next) break
    if (`${next.organization}__${next.billDate}` !== key) break
    rowspan++
  }

  return { rowspan, colspan: 1 }
}

// Pagination
const paginationData = reactive({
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
  // 模拟搜索逻辑，实际这里可以调用接口刷新 rawData
}

const handleReset = () => {
  searchForm.value = {
    organization: "",
    month: ""
  }
}
</script>

<template>
  <div class="app-container">
    <el-card shadow="never" class="search-wrapper">
      <SearchForm v-model="searchForm" :form-items="searchFormItems" @search="handleSearch" @reset="handleReset" />
    </el-card>

    <el-card shadow="never">
      <!-- 汇总平均值展示在表格上方 -->
      <div class="summary-container">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="差旅壹号平均分" label-align="center" align="center">
            <span class="avg-score-text">{{ avgChailvScore }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="梓如商旅平均分" label-align="center" align="center">
            <span class="avg-score-text">{{ avgZiruScore }}</span>
          </el-descriptions-item>
        </el-descriptions>
      </div>

      <el-table :data="tableData" border stripe style="width: 100%" :span-method="spanMethod">
        <el-table-column prop="organization" label="机构名称" min-width="150" align="center" />
        <el-table-column prop="billDate" label="账单日期" width="120" align="center" />
        <el-table-column prop="supplierName" label="供应商名称" width="160" align="center" />
        <el-table-column prop="score" label="分数" width="120" align="center">
          <template #default="{ row }">
            <span class="score-text">{{ row.score }}</span>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页组件 -->
      <div class="pagination-container">
        <el-pagination
          v-model:current-page="paginationData.currentPage"
          v-model:page-size="paginationData.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="totalRows"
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

.score-text {
  color: #409eff;
  font-weight: bold;
}

.summary-container {
  margin-bottom: 20px;
  background-color: var(--v3-body-bg-color);
  color: var(--v3-body-text-color);

  .avg-score-text {
    font-size: 18px;
    font-weight: bold;
    color: #f56c6c;
  }
}
.pagination-container {
  margin-top: 20px;
  display: flex;
  justify-content: flex-end;
}
</style>
