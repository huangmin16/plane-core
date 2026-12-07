<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from "vue"
import { ElMessageBox } from "element-plus"
import { monthDates } from "@/api/railway/client"
import { summaryFields, compareSummary, queryTicketSummary, type SummaryDay } from "@/api/railway/ticket-summary"
import { formatYuan, readFen } from "@/api/railway/money"
import { querySettlementMonth, railwayDemo, railwayGateway } from "@/api/railway/gateway"
import { shanghaiDate } from "@/api/railway/reconciliation"
import type { SettlementMonthPage, SettlementMonthQuery } from "@/api/railway/settlement-month"
import SettlementMonth from "./SettlementMonth.vue"
const today = shanghaiDate()
const month = ref(
  shanghaiDate(new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(4, 6)) - 2, 15))).slice(0, 6)
)
const detailRange = ref<[string, string]>()
const detailSource = ref<Party>()
const detailStatus = ref<SettlementMonthQuery["status"]>()
function drill(row: ReturnType<typeof compareSummary>, source: Party) {
  const dates = [...(row.orderDates ?? [])].sort()
  detailRange.value = dates.length ? [dates[0], dates[dates.length - 1]] : undefined
  detailSource.value = source
  detailStatus.value = row.status === "核对异常" ? "failed" : undefined
  tab.value = "detail"
}
const tab = ref("summary")
const status = ref("核对异常")
const days = ref<SummaryDay[]>([])
const busy = ref(false)
const error = ref("")
const review = shallowRef<SettlementMonthPage>()
const reviewError = ref("")
const receipt = ref("")
const submitting = ref(false)
const canSubmit = computed(() =>
  Boolean(
    review.value?.canSubmitExceptions &&
      review.value.pendingDays &&
      review.value.complete &&
      review.value.marked === review.value.exceptions
  )
)
const page = ref(1)
const reviews = computed(() => days.value.map(compareSummary))
const filtered = computed(() => reviews.value.filter((row) => !status.value || row.status === status.value))
type Party = "group" | "bank"
const sourceOrder = [
  { key: "group", party: "group", label: "集团" },
  { key: "officialGroup", party: "group", label: "集团（12306）", differences: "groupDifferences" },
  { key: "bank", party: "bank", label: "银行" },
  { key: "officialBank", party: "bank", label: "银行（12306）", differences: "bankDifferences" }
] as const
const tableRows = computed(() =>
  filtered.value
    .slice((page.value - 1) * 10, page.value * 10)
    .flatMap((day) => sourceOrder.map((source) => ({ day, source, values: day[source.key] })))
)
const complete = computed(() => days.value.length > 0 && reviews.value.every((row) => row.status !== "待对账"))
const sumNet = (source: Party | "official") =>
  days.value.reduce((sum, row) => sum + (readFen(row[source]?.netTicketPrice) ?? 0), 0)
const monthlyDifference = computed(() =>
  complete.value ? formatYuan(sumNet("official") - sumNet("group") - sumNet("bank")) : "—"
)
const total = (source: Party | "official") => (complete.value ? formatYuan(sumNet(source)) : "—")

function spanRows({ column, rowIndex }: { column: { property: string }; rowIndex: number }) {
  if (["day.date", "day.status"].includes(column.property)) {
    return rowIndex % sourceOrder.length === 0 ? [sourceOrder.length, 1] : [0, 0]
  }
  if (column.property === "actions") return rowIndex % 2 === 0 ? [2, 1] : [0, 0]
}

function dateBand({ rowIndex }: { rowIndex: number }) {
  return Math.floor(rowIndex / sourceOrder.length) % 2 === 1 ? "date-band" : ""
}
function display(value: unknown, key: string) {
  return key.endsWith("Sum") ? (readFen(value) ?? "—") : formatYuan(value)
}
function changeMonth() {
  days.value = []
  page.value = 1
  detailRange.value = undefined
  detailSource.value = undefined
  detailStatus.value = undefined
  review.value = undefined
  reviewError.value = ""
  receipt.value = ""
}
function updateReview(result: SettlementMonthPage) {
  if (result.month !== month.value) return
  review.value = result
  reviewError.value = ""
}
async function loadReview(refresh = false) {
  try {
    updateReview(await querySettlementMonth({ month: month.value, kind: "all", page: 1, refresh }))
  } catch (cause) {
    review.value = undefined
    reviewError.value = cause instanceof Error ? cause.message : "获取标记进度失败"
  }
}
async function load() {
  if (busy.value || submitting.value) return
  busy.value = true
  error.value = ""
  changeMonth()
  try {
    monthDates(month.value)
    await Promise.all([
      queryTicketSummary(month.value).then(
        (rows) => {
          days.value = rows
        },
        (cause: unknown) => {
          error.value = cause instanceof Error ? cause.message : "查询失败"
        }
      ),
      loadReview(true)
    ])
  } catch (e) {
    error.value = e instanceof Error ? e.message : "查询失败"
  } finally {
    busy.value = false
  }
}
async function submitExceptions() {
  const current = review.value
  if (submitting.value || busy.value || !current || !canSubmit.value) return
  submitting.value = true
  try {
    const confirmed = await ElMessageBox.confirm(
      "确认将这个账期内集团已标记的异常按订单日逐批提交给 12306？",
      "提交账期核对异常"
    ).then(
      () => true,
      () => false
    )
    if (!confirmed) return
    receipt.value = ""
    const result = await railwayGateway.command(current.month + "01", {
      type: "submit-settlement-month",
      month: current.month,
      revision: current.revision
    })
    receipt.value = result.message
    await loadReview()
  } catch (cause) {
    await loadReview()
    reviewError.value = cause instanceof Error ? cause.message : "提交核对异常失败"
  } finally {
    submitting.value = false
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
        <el-form inline :disabled="busy || submitting" @submit.prevent="load">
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
              <el-option
                v-for="label in ['核对异常', '核对正常', '待对账']"
                :key="label"
                :label="label"
                :value="label"
              />
            </el-select>
          </el-form-item>
          <el-form-item><el-button type="primary" :loading="busy" native-type="submit">查询</el-button></el-form-item>
          <el-tag v-if="railwayDemo" type="warning" effect="plain">演示环境</el-tag>
        </el-form>
      </el-card>
      <el-card shadow="never" v-loading="busy">
        <el-alert v-if="error" :title="error" type="error" />
        <el-alert v-if="reviewError" :title="reviewError" type="error" />
        <el-alert v-if="receipt" :title="receipt" type="success" />
        <div v-if="review" class="summary-actions">
          <el-tag :type="review.exceptions ? 'danger' : 'success'">
            标记数/总数：{{ review.marked }}/{{ review.exceptions }}
          </el-tag>
          <el-tag v-if="!review.complete" type="warning">日账或订单归属尚未完整</el-tag>
          <el-tag v-if="review.submittedDays" type="success">已提交 {{ review.submittedDays }} 天</el-tag>
          <el-button
            v-if="review.canSubmitExceptions && review.pendingDays"
            type="danger"
            :loading="submitting"
            :disabled="busy || !canSubmit"
            @click="submitExceptions"
          >
            提交账期核对异常
          </el-button>
        </div>
        <el-descriptions :column="5" border
          ><el-descriptions-item label="集团月净票款">{{ total("group") }}</el-descriptions-item
          ><el-descriptions-item label="银行月净票款">{{ total("bank") }}</el-descriptions-item
          ><el-descriptions-item label="12306月净票款">{{ total("official") }}</el-descriptions-item
          ><el-descriptions-item label="月净票款差额">{{ monthlyDifference }}</el-descriptions-item>
          <el-descriptions-item label="异常天数">{{
            reviews.filter((row) => row.status === "核对异常").length
          }}</el-descriptions-item></el-descriptions
        >
        <el-table :data="tableRows" :span-method="spanRows" :row-class-name="dateBand">
          <el-table-column prop="day.date" label="结账日期" width="110" fixed />
          <el-table-column prop="day.status" label="核对状态" width="120"
            ><template #default="{ row }"
              ><el-tag
                :type="row.day.status === '核对正常' ? 'success' : row.day.status === '核对异常' ? 'danger' : 'info'"
                >{{ row.day.status }}</el-tag
              ></template
            ></el-table-column
          >
          <el-table-column label="来源" width="130">
            <template #default="{ row }">{{ row.source.label }}</template>
          </el-table-column>
          <el-table-column v-for="(label, key) in summaryFields" :key="key" :label="label" min-width="135">
            <template #default="{ row }">
              <span
                :class="{
                  difference:
                    row.source.differences &&
                    row.day.status === '核对异常' &&
                    row.day[row.source.differences].includes(key)
                }"
              >
                {{ display(row.values?.[key], key) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="actions" label="操作" width="110" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" :disabled="busy || submitting" @click="drill(row.day, row.source.party)">
                查看明细
              </el-button>
            </template>
          </el-table-column>
        </el-table>
        <el-pagination
          v-model:current-page="page"
          :page-size="10"
          :total="filtered.length"
          layout="total, prev, pager, next"
        />
      </el-card>
    </el-tab-pane>
    <el-tab-pane label="明细对账" name="detail">
      <SettlementMonth
        v-if="tab === 'detail'"
        :initial-month="month"
        :initial-range="detailRange"
        :initial-owner="detailSource"
        :from-summary="detailSource !== undefined"
        :initial-status="detailStatus"
        @review-update="updateReview"
      />
    </el-tab-pane>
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
.summary-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 12px;
}

.el-card + .el-card {
  margin-top: 16px;
}
.difference {
  color: var(--el-color-danger);
  font-weight: 600;
}
.el-table :deep(.date-band) {
  background-color: var(--el-fill-color-lighter);
}
.el-pagination {
  margin-top: 16px;
  justify-content: flex-end;
}
</style>
