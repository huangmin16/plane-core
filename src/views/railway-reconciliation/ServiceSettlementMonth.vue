<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from "vue"
import { ElMessageBox } from "element-plus"
import { monthDays, settlementQuarters } from "@/api/railway/client"
import { railwayDemo, railwayGateway } from "@/api/railway/gateway"
import { shanghaiDate, type CheckSnapshot, type SettlementOwner } from "@/api/railway/reconciliation"
import { formatYuan } from "@/api/railway/money"
import {
  queryServiceFeeSummary,
  reviewServiceFeeOrders,
  serviceFeeSummaryColumns,
  serviceFeeTicketColumns,
  type ServiceFeeDetailRow,
  type ServiceFeeSummaryDay
} from "@/api/railway/service-fee-review"
import { settlementOwnerLabels } from "@/api/railway/settlement-month"
import { hasCompleteSettlementOwners } from "@/api/railway/settlement-review"

const quarters = settlementQuarters(shanghaiDate())
const quarter = shallowRef(quarters.length)
const pageSize = 10
const tab = ref("summary")
const summaryStatus = ref("核对异常")
const detailStatus = ref("failed")
const owner = ref<SettlementOwner>()
const detailDate = ref<string>()
const days = shallowRef<{ date: string; snapshot: CheckSnapshot }[]>([])
const summaries = shallowRef<ServiceFeeSummaryDay[]>()
const summaryError = ref("")
const marked = ref(new Set<string>())
const busy = ref(false)
const loaded = ref(false)
const error = ref("")
const receipt = ref("")
const page = ref(1)
const summaryPage = ref(1)
const viewing = shallowRef<ServiceFeeDetailRow>()
const editing = shallowRef<ServiceFeeDetailRow>()
const ticketNo = ref("")
const amountFen = ref<number>()
const hiddenFields = new Set(["companyNo", "serviceType", "statisticsDate"])
const summaryColumns = Object.entries(serviceFeeSummaryColumns).filter(([field]) => !hiddenFields.has(field))
const detailColumns = Object.entries(serviceFeeTicketColumns).filter(([field]) => !hiddenFields.has(field))
const officialFieldLabels: Record<string, Record<string, string>> = {
  serviceTypeDetail: { "1": "出票", "3": "纸质票" },
  statisticsFlag: { "0": "待核对", "1": "核对失败", "2": "核对成功", "3": "已转账", "4": "已收款" },
  hasEncryptedPassenger: { "1": "已加密" }
}

function displayOfficialField(field: string, value: string | number | undefined) {
  if (value === undefined || value === "") return "—"
  return officialFieldLabels[field]?.[value] ?? value
}

const editTickets = computed(() => {
  const row = editing.value
  return row
    ? (days.value
        .find((day) => day.date === row.date)
        ?.snapshot.local.filter((ticket) => ticket.sequenceNo === row.sequenceNo) ?? [])
    : []
})
function fillAmount() {
  const ticket = editTickets.value.find((ticket) => ticket.ticketNo === ticketNo.value)
  amountFen.value = ticket ? Number(ticket.fields.serviceFee) : undefined
}
function startEdit(row: ServiceFeeDetailRow) {
  if (row.owner !== "group") return
  editing.value = row
  ticketNo.value = row.ticketNo
  fillAmount()
}
function saveEdit() {
  return run(async () => {
    const row = editing.value
    const day = days.value.find((day) => day.date === row?.date)
    if (row?.owner !== "group" || !day || amountFen.value === undefined) return
    const result = await railwayGateway.command(row.date, {
      type: "edit-service-fee",
      revision: day.snapshot.revision,
      sequenceNo: row.sequenceNo,
      ticketNo: ticketNo.value,
      amountFen: amountFen.value
    })
    const next = new Set(marked.value)
    next.delete(key(row))
    marked.value = next
    const snapshot = await railwayGateway.day("service-fees", row.date)
    days.value = days.value.map((item) => (item.date === row.date ? { date: row.date, snapshot } : item))
    editing.value = undefined
    receipt.value = result.message
    await loadSummary()
  })
}
const rows = computed(() => days.value.flatMap(({ date, snapshot }) => reviewServiceFeeOrders(date, snapshot)))
const key = (row: { date: string; sequenceNo: string }) => JSON.stringify([row.date, row.sequenceNo])
const exceptions = computed(() => rows.value.filter((row) => row.owner === "group" && row.abnormal && !row.submitted))
const markedCount = computed(() => exceptions.value.filter((row) => marked.value.has(key(row))).length)
const filtered = computed(() =>
  rows.value
    .flatMap(({ tickets, ...order }) => tickets.map((ticket) => ({ ...order, ...ticket })))
    .filter(
      (row) =>
        (!detailStatus.value || row.abnormal === (detailStatus.value === "failed")) &&
        (!owner.value || row.owner === owner.value) &&
        (!detailDate.value || row.date === detailDate.value)
    )
)
const detailRows = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const showActions = computed(() => owner.value !== "bank" && detailRows.value.some((row) => row.owner !== "bank"))
const sources = { ...settlementOwnerLabels, official: "12306" } as const
const sourceOrder = ["group", "bank", "official"] as const
const summaryDays = computed(() =>
  (summaries.value ?? []).filter((day) => !summaryStatus.value || day.status === summaryStatus.value)
)
const summaryRows = computed(() =>
  summaryDays.value
    .slice((summaryPage.value - 1) * pageSize, summaryPage.value * pageSize)
    .flatMap((day) => sourceOrder.map((source) => ({ day, source, label: sources[source] })))
)
const complete = computed(() => !!summaries.value?.length && summaries.value.every((day) => day.status !== "待对账"))
const totals = computed(() =>
  (summaries.value ?? []).reduce(
    (sum, { sources }) => ({
      group: sum.group + sources.group.amount,
      bank: sum.bank + sources.bank.amount,
      official: sum.official + (sources.official.amount ?? 0)
    }),
    { group: 0, bank: 0, official: 0 }
  )
)
const canSubmit = computed(
  () =>
    loaded.value &&
    exceptions.value.length > 0 &&
    markedCount.value === exceptions.value.length &&
    days.value.every(({ snapshot }) => snapshot.complete && hasCompleteSettlementOwners(snapshot))
)
function drill(day: { date: string; status: string }, source: (typeof sourceOrder)[number]) {
  detailDate.value = day.date
  owner.value = source === "official" ? undefined : source
  detailStatus.value = day.status === "核对异常" ? "failed" : ""
  page.value = 1
  tab.value = "detail"
}
function spanRows({ column, rowIndex }: { column: { property: string }; rowIndex: number }) {
  if (
    column.property === "day.date" ||
    column.property === "day.status" ||
    column.property?.startsWith("day.officialFields.")
  )
    return rowIndex % sourceOrder.length === 0 ? [sourceOrder.length, 1] : [0, 0]
}
function clear() {
  days.value = []
  summaries.value = undefined
  summaryError.value = ""
  marked.value = new Set()
  loaded.value = false
  page.value = 1
  summaryPage.value = 1
  detailDate.value = undefined
  error.value = ""
  receipt.value = ""
}
async function loadSummary() {
  summaryError.value = ""
  try {
    const yesterday = shanghaiDate(new Date(Date.now() - 86400000))
    const months = quarters[quarter.value - 1].months.filter((month) => month <= yesterday.slice(0, 6))
    const results = await Promise.all(months.map(queryServiceFeeSummary))
    summaries.value = results.reverse().flat()
  } catch (cause) {
    summaries.value = undefined
    summaryError.value = cause instanceof Error ? cause.message : "服务费汇总查询失败"
  }
}
async function run(work: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ""
  try {
    await work()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "操作失败"
  } finally {
    busy.value = false
  }
}
async function loadDetails() {
  const yesterday = shanghaiDate(new Date(Date.now() - 86400000))
  const dates = quarters[quarter.value - 1].months.flatMap((month) => monthDays(month, yesterday))
  const previous = new Map(days.value.map(({ date, snapshot }) => [date, snapshot.revision]))
  const result: typeof days.value = []
  for (let i = 0; i < dates.length; i += 5) {
    result.push(
      ...(await Promise.all(
        dates.slice(i, i + 5).map(async (date) => ({ date, snapshot: await railwayGateway.day("service-fees", date) }))
      ))
    )
  }
  days.value = result.reverse()
  const unchanged = new Set(
    result.filter(({ date, snapshot }) => previous.get(date) === snapshot.revision).map(({ date }) => date)
  )
  marked.value = new Set(
    exceptions.value.filter((row) => unchanged.has(row.date) && marked.value.has(key(row))).map(key)
  )
  loaded.value = true
}
function search() {
  return run(async () => {
    page.value = 1
    summaryPage.value = 1
    loaded.value = false
    const [details] = await Promise.allSettled([loadDetails(), loadSummary()])
    if (details.status === "rejected") {
      days.value = []
      marked.value = new Set()
      throw details.reason
    }
  })
}
function toggle(row: ServiceFeeDetailRow) {
  if (row.owner !== "group" || row.submitted || !row.complete) return
  const next = new Set(marked.value)
  const id = key(row)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  marked.value = next
}
function submit() {
  return run(async () => {
    if (!canSubmit.value) return
    const confirmed = await ElMessageBox.confirm("确认按订单日期提交已标记的服务费异常？", "提交服务费核对异常").then(
      () => true,
      () => false
    )
    if (!confirmed) return
    const pendingDates = new Set(exceptions.value.map((row) => row.date))
    for (const day of days.value) {
      if (!pendingDates.has(day.date)) continue
      const result = await railwayGateway.command(day.date, {
        type: "feedback",
        page: "service-fees",
        revision: day.snapshot.revision,
        result: "1"
      })
      day.snapshot.feedback = { result: "1", message: result.message }
      days.value = [...days.value]
    }
    receipt.value = "服务费核对异常已提交"
  })
}
onMounted(() => {
  if (railwayDemo) void search()
})
</script>

<template>
  <el-tabs v-model="tab">
    <el-tab-pane label="汇总对账" name="summary">
      <el-card shadow="never" class="search-card">
        <el-form inline :disabled="busy" @submit.prevent="search">
          <el-form-item label="账期">
            <el-select v-model="quarter" style="width: 180px" @change="clear">
              <el-option v-for="option in quarters" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="对账状态">
            <el-select
              v-model="summaryStatus"
              clearable
              placeholder="全部状态"
              style="width: 150px"
              @change="summaryPage = 1"
            >
              <el-option
                v-for="label in ['核对异常', '核对正常', '待对账']"
                :key="label"
                :label="label"
                :value="label"
              />
            </el-select>
          </el-form-item>
          <el-form-item><el-button type="primary" native-type="submit" :loading="busy">查询</el-button></el-form-item>
          <el-tag v-if="railwayDemo" type="warning">演示环境</el-tag>
        </el-form>
      </el-card>
      <el-card shadow="never" v-loading="busy">
        <el-alert v-if="summaryError" :title="summaryError" type="error" :closable="false" />
        <el-alert v-if="error" :title="error" type="error" :closable="false" />
        <el-alert v-if="receipt" :title="receipt" type="success" :closable="false" />
        <div v-if="loaded" class="toolbar">
          <el-tag :type="exceptions.length ? 'danger' : 'success'"
            >标记数/总数：{{ markedCount }}/{{ exceptions.length }}</el-tag
          >
          <el-button type="danger" :disabled="busy || !canSubmit" @click="submit">提交账期核对异常</el-button>
        </div>
        <el-empty v-if="!summaries" description="选择账期后查询" />
        <template v-else>
          <el-descriptions :column="4" border>
            <el-descriptions-item label="集团账期服务费">{{
              complete ? formatYuan(totals.group) : "—"
            }}</el-descriptions-item>
            <el-descriptions-item label="银行账期服务费">{{
              complete ? formatYuan(totals.bank) : "—"
            }}</el-descriptions-item>
            <el-descriptions-item label="12306 账期服务费">{{
              complete ? formatYuan(totals.official) : "—"
            }}</el-descriptions-item>
            <el-descriptions-item label="账期服务费差额">
              {{ complete ? formatYuan(totals.official - totals.group - totals.bank) : "—" }}
            </el-descriptions-item>
          </el-descriptions>
          <el-table :data="summaryRows" :span-method="spanRows">
            <el-table-column prop="day.date" label="订单日期" width="120" />
            <el-table-column prop="day.status" label="核对状态" width="120">
              <template #default="{ row }">
                <el-tag
                  :type="row.day.status === '核对异常' ? 'danger' : row.day.status === '核对正常' ? 'success' : 'info'"
                >
                  {{ row.day.status }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column
              v-for="[field, label] in summaryColumns"
              :key="field"
              :prop="`day.officialFields.${field}`"
              :label="label"
              :min-width="field === 'serviceFee' ? 150 : 125"
            >
              <template #default="{ row }">
                {{ displayOfficialField(field, row.day.officialFields?.[field]) }}
              </template>
            </el-table-column>
            <el-table-column prop="label" label="来源" width="100" />
            <el-table-column label="服务费总额（分）" min-width="145" align="right">
              <template #default="{ row }">
                <span
                  :class="{
                    difference: row.source === 'official' && row.day.status === '核对异常' && row.day.amountMismatch
                  }"
                >
                  {{
                    row.source !== "official" && !row.day.localComplete
                      ? "—"
                      : (row.day.sources[row.source].amount ?? "—")
                  }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="服务费收费次数" min-width="140" align="right">
              <template #default="{ row }">
                <span
                  :class="{
                    difference: row.source === 'official' && row.day.status === '核对异常' && row.day.countMismatch
                  }"
                >
                  {{
                    row.source !== "official" && !row.day.localComplete
                      ? "—"
                      : (row.day.sources[row.source].count ?? "—")
                  }}
                </span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="110" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="drill(row.day, row.source)"> 查看明细 </el-button>
              </template>
            </el-table-column>
          </el-table>
          <el-pagination
            v-model:current-page="summaryPage"
            :page-size="pageSize"
            :total="summaryDays.length"
            layout="total, prev, pager, next"
          />
        </template>
      </el-card>
    </el-tab-pane>
    <el-tab-pane label="明细对账" name="detail">
      <el-card shadow="never" class="search-card">
        <el-form inline :disabled="busy" @submit.prevent="search">
          <el-form-item label="归属方">
            <el-select v-model="owner" clearable placeholder="全部" style="width: 120px" @change="page = 1">
              <el-option v-for="(label, value) in settlementOwnerLabels" :key="value" :label="label" :value="value" />
            </el-select>
          </el-form-item>
          <el-form-item label="对账状态"
            ><el-select v-model="detailStatus" clearable placeholder="全部" style="width: 140px" @change="page = 1"
              ><el-option label="核对异常" value="failed" /><el-option label="核对正常" value="normal" /></el-select
          ></el-form-item>
          <el-form-item label="账期">
            <el-select v-model="quarter" style="width: 180px" @change="clear">
              <el-option v-for="option in quarters" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
          </el-form-item>
          <el-form-item><el-button type="primary" native-type="submit" :loading="busy">查询</el-button></el-form-item>
          <el-tag v-if="railwayDemo" type="warning">演示环境</el-tag>
        </el-form>
      </el-card>
      <el-card shadow="never" v-loading="busy">
        <el-alert v-if="error" :title="error" type="error" :closable="false" />
        <el-alert v-if="receipt" :title="receipt" type="success" :closable="false" />
        <el-empty v-if="!loaded" description="选择账期后查询" />
        <template v-else>
          <el-table :data="detailRows" stripe>
            <el-table-column label="订单日期" width="120">
              <template #default="{ row }">{{ row.orderDate ?? row.date }}</template>
            </el-table-column>
            <el-table-column label="核对状态" width="120">
              <template #default="{ row }">
                <el-tag :type="row.abnormal ? 'danger' : 'success'">{{
                  row.abnormal ? "核对异常" : "核对正常"
                }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="sequenceNo" label="订单号" min-width="200" />
            <el-table-column prop="ticketNo" label="票号" min-width="170" />
            <el-table-column label="归属方" width="100">
              <template #default="{ row }">{{
                row.owner ? sources[(row as ServiceFeeDetailRow).owner!] : "待归属"
              }}</template>
            </el-table-column>
            <el-table-column label="12306 服务费（分）" min-width="145" align="right"
              ><template #default="{ row }">{{ row.official ?? "—" }}</template></el-table-column
            >
            <el-table-column label="系统服务费（分）" min-width="140" align="right"
              ><template #default="{ row }">{{ row.local ?? "—" }}</template></el-table-column
            >
            <el-table-column
              v-for="[field, label] in detailColumns"
              :key="field"
              :label="label"
              :min-width="field === 'statisticsFlag' ? 145 : 105"
            >
              <template #default="{ row }">{{ displayOfficialField(field, row.fields[field]) }}</template>
            </el-table-column>
            <el-table-column v-if="showActions" label="操作" width="145" fixed="right"
              ><template #default="{ row }"
                ><el-button
                  v-if="row.owner !== 'bank' && (row.owner !== 'group' || !row.abnormal)"
                  link
                  type="primary"
                  @click="viewing = row"
                  >查看</el-button
                >
                <el-button
                  v-if="row.owner === 'group' && row.abnormal && row.local !== undefined"
                  link
                  type="primary"
                  :disabled="busy || row.submitted || !row.complete"
                  @click="startEdit(row)"
                  >修改</el-button
                ><el-button
                  v-if="row.owner === 'group' && row.abnormal"
                  link
                  :type="row.submitted || marked.has(key(row)) ? 'default' : 'danger'"
                  :disabled="busy || row.submitted || !row.complete"
                  @click="toggle(row)"
                  >{{ row.submitted ? "已提交" : marked.has(key(row)) ? "取消标记" : "标记异常" }}</el-button
                ></template
              ></el-table-column
            >
          </el-table>
          <el-pagination
            v-model:current-page="page"
            :page-size="pageSize"
            :total="filtered.length"
            layout="total, prev, pager, next"
          />
        </template>
      </el-card>
    </el-tab-pane>
  </el-tabs>
  <el-dialog :model-value="Boolean(viewing)" title="查看服务费记录" @close="viewing = undefined">
    <el-descriptions v-if="viewing" :column="1" border>
      <el-descriptions-item label="订单号">{{ viewing.sequenceNo }}</el-descriptions-item>
      <el-descriptions-item label="票号">{{ viewing.ticketNo }}</el-descriptions-item>
      <el-descriptions-item label="12306 服务费">{{ formatYuan(viewing.official) }}</el-descriptions-item>
      <el-descriptions-item label="系统服务费">{{ formatYuan(viewing.local) }}</el-descriptions-item>
    </el-descriptions>
  </el-dialog>
  <el-dialog :model-value="Boolean(editing)" title="修改系统服务费" @close="editing = undefined">
    <el-form :disabled="busy" label-width="100px">
      <el-form-item label="车票"
        ><el-select v-model="ticketNo" @change="fillAmount"
          ><el-option
            v-for="ticket in editTickets"
            :key="ticket.ticketNo"
            :label="ticket.ticketNo"
            :value="ticket.ticketNo" /></el-select
      ></el-form-item>
      <el-form-item label="服务费（分）"><el-input-number v-model="amountFen" :min="0" :precision="0" /></el-form-item>
    </el-form>
    <template #footer
      ><el-button :disabled="busy" @click="editing = undefined">取消</el-button
      ><el-button
        type="primary"
        :loading="busy"
        :disabled="!Number.isSafeInteger(amountFen) || amountFen! < 0"
        @click="saveEdit"
        >保存</el-button
      ></template
    >
  </el-dialog>
</template>

<style scoped>
.search-card :deep(.el-form) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px 24px;
}
.search-card :deep(.el-form-item) {
  margin: 0;
}
.search-card {
  margin-bottom: 16px;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-bottom: 12px;
}
.difference {
  color: var(--el-color-danger);
  font-weight: 600;
}
.el-pagination {
  margin-top: 16px;
  justify-content: flex-end;
}
</style>
