<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from "vue"
import { quarterCallDates, settlementQuarters } from "@/api/railway/client"
import { apiClasses, type ApiFeePage, type ApiFeeQuery } from "@/api/railway/api-fees"
import { queryApiFees, railwayDemo } from "@/api/railway/gateway"
import { readFen } from "@/api/railway/money"
import { shanghaiDate } from "@/api/railway/reconciliation"
const quarters = settlementQuarters(shanghaiDate())
const quarter = shallowRef(quarters.length)
const range = ref<[string, string]>()
const apiClass = ref("")
const active = shallowRef<Omit<ApiFeeQuery, "page">>()
const result = shallowRef<ApiFeePage>()
const busy = ref(false)
const error = ref("")
const columns = {
  statisticsDate: "统计日期",
  apiClass: "接口分类",
  requestSuccess: "12306记录次数",
  requestTotal: "系统记录次数",
  serviceFee: "单价（分/次）",
  deductCount: "当日抵扣次数",
  realServiceFee: "实际应付服务费（分）",
  apiCallCount: "流量调用次数"
}
const dateSpans = computed(() => {
  const rows = result.value?.rows ?? []
  const spans: number[] = []
  let first = 0
  for (const [index, row] of rows.entries()) {
    if (index > 0 && row.statisticsDate && row.statisticsDate === rows[index - 1].statisticsDate) {
      spans[first] += 1
      spans.push(0)
    } else {
      first = index
      spans.push(1)
    }
  }
  return spans
})

function spanRows({ column, rowIndex }: { column: { property: string }; rowIndex: number }) {
  if (column.property !== "statisticsDate") return
  const rowspan = dateSpans.value[rowIndex] ?? 1
  return [rowspan, rowspan ? 1 : 0]
}

function countsDiffer(system: unknown, official: unknown) {
  const systemCount = readFen(system)
  const officialCount = readFen(official)
  return systemCount !== undefined && officialCount !== undefined && systemCount !== officialCount
}

const amountFormat = new Intl.NumberFormat("zh-CN", {
  style: "currency",
  currency: "CNY",
  maximumFractionDigits: 8
})

function formatFen(value?: number) {
  return typeof value === "number" && Number.isFinite(value) ? amountFormat.format(value / 100) : "待核对"
}

function summarizeFees({ columns }: { columns: { property: string }[] }) {
  const owner = result.value?.amountsByOwner
  const amounts: Record<string, number | undefined> = {
    group: owner?.group,
    bank: owner?.bank,
    unassigned: owner?.unassigned,
    totalAmountFen: result.value?.totalAmountFen
  }
  return columns.map(({ property }) => (property === "apiClass" ? "合计" : formatFen(amounts[property])))
}

function changeQuarter() {
  range.value = undefined
  active.value = undefined
  result.value = undefined
  error.value = ""
}

async function load(page = 1, search = false) {
  if (busy.value) return
  if (search) {
    active.value = undefined
    result.value = undefined
    try {
      const yesterday = shanghaiDate(new Date(Date.now() - 86400000))
      const dates = quarterCallDates(quarters[quarter.value - 1], yesterday, range.value)
      active.value = { ...dates, apiClass: apiClass.value || undefined }
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : "请选择有效账期"
      return
    }
  }
  if (!active.value) return
  busy.value = true
  error.value = ""
  try {
    result.value = await queryApiFees({ ...active.value, page })
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "查询失败"
  } finally {
    busy.value = false
  }
}
onMounted(() => {
  void load(1, true)
})
</script>
<template>
  <el-card shadow="never" class="search-card">
    <el-form :disabled="busy" @submit.prevent="load(1, true)">
      <el-form-item label="账期">
        <el-select v-model="quarter" style="width: 180px" @change="changeQuarter">
          <el-option v-for="option in quarters" :key="option.value" :label="option.label" :value="option.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="调用日期"
        ><el-date-picker
          v-model="range"
          type="daterange"
          value-format="YYYYMMDD"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
      /></el-form-item>
      <el-form-item label="接口分类"
        ><el-select v-model="apiClass" clearable placeholder="全部" style="width: 160px"
          ><el-option v-for="(label, value) in apiClasses" :key="value" :label="label" :value="value" /></el-select
      ></el-form-item>
      <el-form-item><el-button native-type="submit" type="primary" :loading="busy">查询</el-button></el-form-item>
      <el-tag v-if="railwayDemo" type="warning">演示环境</el-tag>
    </el-form>
  </el-card>
  <el-card shadow="never" v-loading="busy">
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <el-empty v-if="!result" description="选择条件后查询" />
    <template v-else>
      <el-card shadow="never" class="fee-summary">
        <template #header>费用汇总</template>
        <el-table
          :data="result.amountsByClass ?? []"
          size="small"
          class="fee-breakdown"
          show-summary
          :summary-method="summarizeFees"
          aria-label="按接口分类的费用明细"
          empty-text="暂无分类费用明细"
        >
          <el-table-column prop="apiClass" label="接口分类" min-width="130">
            <template #default="{ row }">{{ apiClasses[row.apiClass] ?? (row.apiClass || "未分类") }}</template>
          </el-table-column>
          <el-table-column prop="group" label="集团" min-width="105" align="right">
            <template #default="{ row }">{{ formatFen(row.amountsByOwner?.group) }}</template>
          </el-table-column>
          <el-table-column prop="bank" label="银行" min-width="105" align="right">
            <template #default="{ row }">{{ formatFen(row.amountsByOwner?.bank) }}</template>
          </el-table-column>
          <el-table-column
            v-if="result.amountsByClass?.some((row) => row.amountsByOwner?.unassigned)"
            prop="unassigned"
            label="待归属"
            min-width="105"
            align="right"
          >
            <template #default="{ row }">{{ formatFen(row.amountsByOwner?.unassigned) }}</template>
          </el-table-column>
          <el-table-column prop="totalAmountFen" label="小计" min-width="105" align="right">
            <template #default="{ row }">{{ formatFen(row.totalAmountFen) }}</template>
          </el-table-column>
        </el-table>
      </el-card>
      <el-table :data="result.rows" :span-method="spanRows" stripe empty-text="暂无 API 服务费记录">
        <el-table-column
          v-for="(label, field) in columns"
          :key="field"
          :prop="field"
          :label="label"
          :min-width="field === 'realServiceFee' ? 170 : 125"
        >
          <template #default="{ row }">
            <span
              :class="{
                'count-difference': field === 'requestTotal' && countsDiffer(row.requestTotal, row.requestSuccess)
              }"
            >
              {{ field === "apiClass" ? (apiClasses[row[field]] ?? row[field] ?? "—") : (row[field] ?? "—") }}
            </span>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        :current-page="result.page"
        :page-size="result.pageSize"
        :page-count="Math.max(1, result.totalPages)"
        :disabled="busy"
        layout="prev, pager, next"
        @current-change="load($event)"
      />
    </template>
  </el-card>
</template>
<style scoped>
.search-card {
  margin-bottom: 16px;
}
.search-card :deep(.el-form) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px 24px;
}
.search-card :deep(.el-form-item) {
  margin: 0;
}
.fee-summary {
  --el-card-padding: 14px;
  margin: 0 0 12px;
}
.fee-breakdown :deep(.el-table__footer-wrapper) {
  font-weight: 600;
}
.el-pagination {
  margin-top: 16px;
  justify-content: flex-end;
}
.count-difference {
  color: var(--el-color-danger);
}
</style>
