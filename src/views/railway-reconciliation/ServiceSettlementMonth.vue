<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from "vue"
import { ElMessageBox } from "element-plus"
import { monthDays } from "@/api/railway/client"
import { railwayDemo, railwayGateway } from "@/api/railway/gateway"
import { compareSnapshot, shanghaiDate, type CheckSnapshot } from "@/api/railway/reconciliation"
import { formatYuan } from "@/api/railway/money"

const today = shanghaiDate()
const previousMonth = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(4, 6)) - 2, 15))
const month = ref(shanghaiDate(previousMonth).slice(0, 6))
const pageSize = 10
const status = ref("failed")
const range = ref<[string, string]>()
const days = shallowRef<{ date: string; snapshot: CheckSnapshot }[]>([])
const marked = ref(new Set<string>())
const busy = ref(false)
const loaded = ref(false)
const error = ref("")
const receipt = ref("")
const page = ref(1)
const editing = ref<{ date: string; sequenceNo: string }>()
const ticketNo = ref("")
const amountFen = ref<number>()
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
function startEdit(row: { date: string; sequenceNo: string }) {
  editing.value = row
  ticketNo.value = editTickets.value[0]?.ticketNo ?? ""
  fillAmount()
}
function saveEdit() {
  return run(async () => {
    const row = editing.value
    const day = days.value.find((day) => day.date === row?.date)
    if (!row || !day || amountFen.value === undefined) return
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
    day.snapshot = await railwayGateway.day("service-fees", row.date)
    days.value = [...days.value]
    editing.value = undefined
    receipt.value = result.message
  })
}
const rows = computed(() =>
  days.value.flatMap(({ date, snapshot }) => {
    const orders = new Map<
      string,
      { date: string; sequenceNo: string; official?: number; local?: number; abnormal: boolean; submitted: boolean }
    >()
    for (const difference of compareSnapshot("service-fees", snapshot)) {
      const sequenceNo = (difference.official ?? difference.local)!.sequenceNo
      const row = orders.get(sequenceNo) ?? { date, sequenceNo, abnormal: false, submitted: Boolean(snapshot.feedback) }
      if (difference.official) row.official = (row.official ?? 0) + Number(difference.official.fields.serviceFee)
      if (difference.local) row.local = (row.local ?? 0) + Number(difference.local.fields.serviceFee)
      row.abnormal ||= Boolean(difference.code)
      orders.set(sequenceNo, row)
    }
    return [...orders.values()]
  })
)
const key = (row: { date: string; sequenceNo: string }) => JSON.stringify([row.date, row.sequenceNo])
const exceptions = computed(() => rows.value.filter((row) => row.abnormal && !row.submitted))
const markedCount = computed(() => exceptions.value.filter((row) => marked.value.has(key(row))).length)
const filtered = computed(() =>
  rows.value.filter(
    (row) =>
      (!status.value || row.abnormal === (status.value === "failed")) &&
      (!range.value || (row.date >= range.value[0] && row.date <= range.value[1]))
  )
)
const totals = computed(() =>
  rows.value.reduce(
    (sum, row) => ({ official: sum.official + (row.official ?? 0), local: sum.local + (row.local ?? 0) }),
    { official: 0, local: 0 }
  )
)
const canSubmit = computed(
  () =>
    loaded.value &&
    exceptions.value.length > 0 &&
    markedCount.value === exceptions.value.length &&
    days.value.every((day) => day.snapshot.complete)
)
function clear() {
  days.value = []
  marked.value = new Set()
  loaded.value = false
  page.value = 1
  error.value = ""
  receipt.value = ""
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
function search() {
  return run(async () => {
    clear()
    const dates = monthDays(month.value, shanghaiDate(new Date(Date.now() - 86400000)))
    const result: typeof days.value = []
    for (let i = 0; i < dates.length; i += 5)
      result.push(
        ...(await Promise.all(
          dates
            .slice(i, i + 5)
            .map(async (date) => ({ date, snapshot: await railwayGateway.day("service-fees", date) }))
        ))
      )
    days.value = result.reverse()
    loaded.value = true
  })
}
function toggle(row: { date: string; sequenceNo: string }) {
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
    for (const day of days.value) {
      if (day.snapshot.feedback || !compareSnapshot("service-fees", day.snapshot).some((row) => row.code)) continue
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
  <el-card shadow="never" class="search-card">
    <el-form inline :disabled="busy" @submit.prevent="search">
      <el-form-item label="对账状态"
        ><el-select v-model="status" clearable style="width: 140px" @change="page = 1"
          ><el-option label="对账失败" value="failed" /><el-option label="核对正常" value="normal" /></el-select
      ></el-form-item>
      <el-form-item label="订单时间"
        ><el-date-picker v-model="range" type="daterange" value-format="YYYYMMDD" @change="page = 1"
      /></el-form-item>
      <el-form-item label="账期"
        ><el-date-picker v-model="month" type="month" value-format="YYYYMM" @change="clear"
      /></el-form-item>
      <el-form-item
        ><el-button type="primary" native-type="submit" :loading="busy" :disabled="!month"
          >查询</el-button
        ></el-form-item
      >
      <el-tag v-if="railwayDemo" type="warning">演示环境</el-tag>
    </el-form>
  </el-card>
  <el-card shadow="never" v-loading="busy">
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <el-alert v-if="receipt" :title="receipt" type="success" :closable="false" />
    <el-empty v-if="!loaded" description="选择账期后查询" />
    <template v-else>
      <el-descriptions :column="3" border>
        <el-descriptions-item label="12306 账期服务费">{{ formatYuan(totals.official) }}</el-descriptions-item>
        <el-descriptions-item label="系统账期服务费">{{ formatYuan(totals.local) }}</el-descriptions-item>
        <el-descriptions-item label="总金额差额（12306 − 系统）">{{
          formatYuan(totals.official - totals.local)
        }}</el-descriptions-item>
      </el-descriptions>
      <div class="toolbar">
        <el-tag :type="exceptions.length ? 'danger' : 'success'"
          >标记数/总数：{{ markedCount }}/{{ exceptions.length }}</el-tag
        ><el-button type="danger" :disabled="busy || !canSubmit" @click="submit">提交账期核对异常</el-button>
      </div>
      <el-table :data="filtered.slice((page - 1) * pageSize, page * pageSize)" stripe>
        <el-table-column prop="date" label="订单日期" width="120" />
        <el-table-column prop="sequenceNo" label="订单号" min-width="200" />
        <el-table-column label="12306 服务费"
          ><template #default="{ row }">{{ formatYuan(row.official) }}</template></el-table-column
        >
        <el-table-column label="系统服务费"
          ><template #default="{ row }">{{ formatYuan(row.local) }}</template></el-table-column
        >
        <el-table-column label="核对状态"
          ><template #default="{ row }"
            ><el-tag :type="row.abnormal ? 'danger' : 'success'">{{
              row.abnormal ? "核对异常" : "核对正常"
            }}</el-tag></template
          ></el-table-column
        >
        <el-table-column label="操作"
          ><template #default="{ row }"
            ><el-button
              v-if="row.abnormal && row.local !== undefined"
              link
              type="primary"
              :disabled="busy || row.submitted"
              @click="startEdit(row)"
              >修改</el-button
            ><el-button
              v-if="row.abnormal"
              link
              :type="row.submitted || marked.has(key(row)) ? 'default' : 'danger'"
              :disabled="busy || row.submitted"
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
  align-items: center;
  gap: 12px;
  margin: 16px 0;
}
.el-pagination {
  margin-top: 16px;
  justify-content: flex-end;
}
</style>
