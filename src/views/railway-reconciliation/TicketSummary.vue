<script setup lang="ts">
import { computed, onMounted, ref } from "vue"
import { monthDates } from "@/api/railway/client"
import { summaryFields, compareSummary, queryTicketSummary, type SummaryDay } from "@/api/railway/ticket-summary"
import { formatYuan, readFen } from "@/api/railway/money"
import { railwayDemo } from "@/api/railway/gateway"
import { shanghaiDate } from "@/api/railway/reconciliation"
import SettlementMonth from "./SettlementMonth.vue"
const today = shanghaiDate()
const month = ref(
  shanghaiDate(new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(4, 6)) - 2, 15))).slice(0, 6)
)
const detailRange = ref<[string, string]>()
function drill(row: SummaryDay) {
  const dates = [...(row.orderDates ?? [])].sort()
  detailRange.value = dates.length ? [dates[0], dates[dates.length - 1]] : undefined
  tab.value = "detail"
}
const tab = ref("summary")
const status = ref("核对异常")
const days = ref<SummaryDay[]>([])
const busy = ref(false)
const error = ref("")
const page = ref(1)
const reviews = computed(() => days.value.map(compareSummary))
const filtered = computed(() => reviews.value.filter((row) => !status.value || row.status === status.value))
const complete = computed(() => days.value.length > 0 && reviews.value.every((row) => row.status !== "待对账"))
const monthlyDifference = computed(() =>
  complete.value
    ? formatYuan(
        days.value.reduce(
          (sum, row) => sum + readFen(row.official?.netTicketPrice)! - readFen(row.local?.netTicketPrice)!,
          0
        )
      )
    : "—"
)
const total = (side: "official" | "local") =>
  complete.value ? formatYuan(days.value.reduce((sum, row) => sum + readFen(row[side]?.netTicketPrice)!, 0)) : "—"
function display(value: unknown, key: string) {
  return key.endsWith("Sum") ? (readFen(value) ?? "—") : formatYuan(value)
}
function changeMonth() {
  days.value = []
  page.value = 1
}
async function load() {
  if (busy.value) return
  busy.value = true
  error.value = ""
  days.value = []
  page.value = 1
  try {
    monthDates(month.value)
    days.value = await queryTicketSummary(month.value)
  } catch (e) {
    error.value = e instanceof Error ? e.message : "查询失败"
  } finally {
    busy.value = false
  }
}
onMounted(() => {
  if (railwayDemo) void load()
})
</script>
<template>
  <el-tabs v-model="tab">
    <el-tab-pane label="汇总对账" name="summary">
      <el-card shadow="never" class="summary-search">
        <el-form inline :disabled="busy" @submit.prevent="load">
          <el-form-item label="账期">
            <el-date-picker
              v-model="month"
              type="month"
              format="YYYY-MM"
              value-format="YYYYMM"
              placeholder="请选择账期"
              :clearable="false"
              style="width: 180px"
              @change="changeMonth"
            />
          </el-form-item>
          <el-form-item label="对账状态">
            <el-select v-model="status" clearable placeholder="全部状态" style="width: 180px" @change="page = 1">
              <el-option v-for="label in ['核对异常', '核对正常']" :key="label" :label="label" :value="label" />
            </el-select>
          </el-form-item>
          <el-form-item><el-button type="primary" :loading="busy" native-type="submit">查询</el-button></el-form-item>
          <el-tag v-if="railwayDemo" type="warning" effect="plain" class="demo-tag">演示环境</el-tag>
        </el-form>
      </el-card>
      <el-card shadow="never" v-loading="busy">
        <el-alert v-if="error" :title="error" type="error" />
        <el-descriptions :column="4" border
          ><el-descriptions-item label="12306月净票款">{{ total("official") }}</el-descriptions-item
          ><el-descriptions-item label="系统月净票款">{{ total("local") }}</el-descriptions-item
          ><el-descriptions-item label="月净票款差额">{{ monthlyDifference }}</el-descriptions-item>
          <el-descriptions-item label="异常天数">{{
            reviews.filter((row) => row.status === "核对异常").length
          }}</el-descriptions-item></el-descriptions
        >
        <el-table :data="filtered.slice((page - 1) * 10, page * 10)" stripe>
          <el-table-column prop="date" label="结账日期" width="110" fixed />
          <el-table-column label="来源" width="90"
            ><template #default
              ><div>12306</div>
              <div>系统</div></template
            ></el-table-column
          >
          <el-table-column v-for="(label, key) in summaryFields" :key="key" :label="label" min-width="135"
            ><template #default="{ row }"
              ><div>{{ display(row.official?.[key], key) }}</div>
              <div :class="{ difference: row.status === '核对异常' && row.differences.includes(key) }">
                {{ display(row.local?.[key], key) }}
              </div></template
            ></el-table-column
          >
          <el-table-column label="核对状态" width="120"
            ><template #default="{ row }"
              ><el-tag :type="row.status === '核对正常' ? 'success' : row.status === '核对异常' ? 'danger' : 'info'">{{
                row.status
              }}</el-tag></template
            ></el-table-column
          >
          <el-table-column label="操作" width="110" fixed="right"
            ><template #default="{ row }"
              ><el-button link type="primary" @click="drill(row)">查看明细</el-button></template
            ></el-table-column
          >
        </el-table>
        <el-pagination
          v-model:current-page="page"
          :page-size="10"
          :total="filtered.length"
          layout="total, prev, pager, next"
        />
      </el-card>
    </el-tab-pane>
    <el-tab-pane label="明细对账" name="detail"
      ><SettlementMonth v-if="tab === 'detail'" :initial-month="month" :initial-range="detailRange"
    /></el-tab-pane>
  </el-tabs>
</template>
<style scoped>
.summary-search :deep(.el-form) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px 24px;
}
.summary-search :deep(.el-form-item) {
  margin: 0;
}
.summary-search .demo-tag {
  margin-left: auto;
}
@media (max-width: 640px) {
  .summary-search .demo-tag {
    margin-left: 0;
  }
}

.el-card + .el-card {
  margin-top: 16px;
}
.difference {
  color: var(--el-color-danger);
}
.el-table :deep(.cell > div) {
  line-height: 28px;
}
.el-pagination {
  margin-top: 16px;
  justify-content: flex-end;
}
</style>
