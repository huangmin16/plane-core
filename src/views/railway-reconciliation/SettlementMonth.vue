<script setup lang="ts">
import { computed, onMounted, ref, shallowRef, watch } from "vue"
import { querySettlementMonth, railwayDemo, railwayGateway } from "@/api/railway/gateway"
import { formatYuan } from "@/api/railway/money"
import { shanghaiDate } from "@/api/railway/reconciliation"
import {
  settlementAmounts,
  settlementOwnerLabels,
  type SettlementMonthPage,
  type SettlementMonthQuery
} from "@/api/railway/settlement-month"

const props = defineProps<{
  initialMonth?: string
  initialRange?: [string, string]
  initialOwner?: SettlementMonthQuery["owner"]
  initialStatus?: SettlementMonthQuery["status"]
  fromSummary?: boolean
}>()
const emit = defineEmits<{ reviewUpdate: [result: SettlementMonthPage] }>()
const today = shanghaiDate()
const previousMonth = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(4, 6)) - 2, 15))
const month = ref(props.initialMonth ?? shanghaiDate(previousMonth).slice(0, 6))
const page = ref(1)
const status = ref<SettlementMonthQuery["status"]>(props.fromSummary ? props.initialStatus : "failed")
const owner = ref(props.initialOwner)
const orderRange = computed(() => (month.value === props.initialMonth ? props.initialRange : undefined))
const data = shallowRef<SettlementMonthPage>()
const showActions = computed(() => owner.value !== "bank" && data.value?.rows.some((row) => row.owner !== "bank"))
const busy = ref(false)
const error = ref("")
const receipt = ref("")
type ReviewRow = SettlementMonthPage["rows"][number]
const typeLabels = { sale: "订票", resign: "改签", refund: "退票" }
const viewing = shallowRef<ReviewRow>()
const edit = shallowRef<ReviewRow>()
const amountColumns = [
  { key: "booking", label: "票价" },
  { key: "original", label: "原票票价" },
  { key: "resignTicketPrice", label: "改签票价" },
  { key: "refund", label: "退款总额" },
  { key: "returnCost", label: "退票手续费" },
  { key: "resignCost", label: "改签手续费" },
  { key: "ticketPriceDiff", label: "差价" },
  { key: "actualPayment", label: "实收实付" },
  { key: "resignFee", label: "改签费" }
]
function cellAmount(row: ReviewRow, side: "official" | "local", column: string) {
  const key =
    column === "booking"
      ? row.kind === "sale"
        ? "ticketPrice"
        : ""
      : column === "original"
        ? row.kind !== "sale"
          ? "ticketPrice"
          : ""
        : column === "refund"
          ? row.kind === "resign"
            ? "resignTotal"
            : "returnTotal"
          : column
  return formatYuan(row[side]?.[key])
}
const ticketNo = ref("")
const field = ref("")
const amountFen = ref<number>()
const editAmounts = computed(() => (edit.value ? settlementAmounts[edit.value.kind] : {}))
function fillAmount() {
  const value = edit.value?.localTickets.find((ticket) => ticket.ticketNo === ticketNo.value)?.fields[field.value]
  amountFen.value = value === undefined ? undefined : Number(value)
}
function startEdit(row: ReviewRow) {
  if (row.owner !== "group") return
  edit.value = row
  ticketNo.value = row.localTickets[0]?.ticketNo ?? ""
  field.value = Object.keys(settlementAmounts[row.kind])[0]
  fillAmount()
}
function saveEdit() {
  const row = edit.value
  const amount = amountFen.value
  if (row?.owner !== "group" || amount === undefined || !Number.isSafeInteger(amount)) return
  return run(async () => {
    const result = await railwayGateway.command(row.date, {
      type: "edit-settlement-order",
      revision: row.revision,
      sequenceNo: row.sequenceNo,
      kind: row.kind,
      ticketNo: ticketNo.value,
      field: field.value,
      amountFen: amount
    })
    receipt.value = result.message
    edit.value = undefined
    await requestPage()
  })
}
function amountSummary(row: ReviewRow, side: "local" | "official") {
  const values = row[side]
  if (!values) return "—"
  return Object.entries(settlementAmounts[row.kind])
    .filter(([key]) => values[key] !== undefined)
    .map(([key, label]) => `${label} ${formatYuan(values[key])}`)
    .join(" / ")
}

async function requestPage(refresh = false) {
  const result = await querySettlementMonth({
    month: month.value,
    kind: "all",
    page: page.value,
    refresh,
    status: status.value || undefined,
    owner: owner.value || undefined,
    startDate: orderRange.value?.[0],
    endDate: orderRange.value?.[1]
  })
  data.value = result
  emit("reviewUpdate", result)
}

async function run(work: () => Promise<void>) {
  if (busy.value || !month.value) return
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
function clear() {
  data.value = undefined
  error.value = ""
  receipt.value = ""
}
function search() {
  return run(async () => {
    clear()
    page.value = 1
    await requestPage(true)
  })
}
function selectPage(next: number) {
  page.value = next
  return run(() => requestPage())
}
function markOrder({ date, revision, sequenceNo, marked, owner }: ReviewRow) {
  if (owner !== "group") return
  return run(async () => {
    receipt.value = ""
    await railwayGateway.command(date, {
      type: "mark-settlement-order",
      revision,
      sequenceNo,
      marked: !marked
    })
    await requestPage()
  })
}
watch(
  () => [props.initialMonth, props.initialRange, props.initialOwner, props.initialStatus, props.fromSummary] as const,
  () => {
    month.value = props.initialMonth ?? month.value
    owner.value = props.initialOwner
    status.value = props.fromSummary ? props.initialStatus : "failed"
    void search()
  }
)
onMounted(() => {
  if (props.fromSummary) void run(() => requestPage().catch(() => requestPage(true)))
  else if (railwayDemo) void search()
})
</script>

<template>
  <el-card shadow="never" class="railway-search">
    <el-form inline :disabled="busy" @submit.prevent="search">
      <el-form-item label="归属方">
        <el-select v-model="owner" clearable placeholder="全部" style="width: 120px" @change="clear">
          <el-option v-for="(label, value) in settlementOwnerLabels" :key="value" :label="label" :value="value" />
        </el-select>
      </el-form-item>
      <el-form-item label="对账状态">
        <el-select v-model="status" placeholder="全部" clearable style="width: 140px" @change="clear">
          <el-option label="核对异常" value="failed" />
          <el-option label="核对正常" value="normal" />
        </el-select>
      </el-form-item>
      <el-form-item label="账期">
        <el-date-picker v-model="month" type="month" format="YYYY-MM" value-format="YYYYMM" @change="clear" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" native-type="submit" :loading="busy" :disabled="!month">查询</el-button>
      </el-form-item>
      <el-tag v-if="railwayDemo" type="warning" effect="plain">演示环境</el-tag>
    </el-form>
  </el-card>
  <el-card shadow="never">
    <el-alert v-if="error" :title="error" type="error" :closable="false" class="notice" />
    <el-alert v-if="receipt" :title="receipt" type="success" :closable="false" class="notice" />
    <el-empty v-if="!data && !error" :description="busy ? '正在查询' : '选择账期后查询'" :image-size="72" />
    <section v-if="data" v-loading="busy" aria-label="票款对账结果">
      <el-descriptions :column="3" border>
        <el-descriptions-item label="12306 账期净票款">{{ formatYuan(data.totals.official) }}</el-descriptions-item>
        <el-descriptions-item label="系统账期净票款">{{ formatYuan(data.totals.local) }}</el-descriptions-item>
        <el-descriptions-item label="总金额差额（12306 − 系统）">
          {{ formatYuan(data.totals.official - data.totals.local) }}
        </el-descriptions-item>
      </el-descriptions>
      <el-table :data="data.rows" stripe empty-text="该账期暂无此类票款">
        <el-table-column prop="date" label="订单日期" width="105" />
        <el-table-column label="核对状态" width="120">
          <template #default="{ row }">
            <el-tag v-if="row.abnormal" type="danger">核对异常</el-tag>
            <el-tag v-else type="success">核对正常</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="sequenceNo" label="订单号" min-width="180" />
        <el-table-column label="归属方" width="90">
          <template #default="{ row }">{{
            row.owner ? settlementOwnerLabels[(row as ReviewRow).owner!] : "待归属"
          }}</template>
        </el-table-column>
        <el-table-column label="交易类型" width="90">
          <template #default="{ row }">{{ typeLabels[(row as ReviewRow).kind] }}</template>
        </el-table-column>
        <el-table-column label="数据来源" width="95">
          <template #default
            ><div class="amount-pair">
              <div>12306</div>
              <div>系统</div>
            </div></template
          >
        </el-table-column>
        <el-table-column
          v-for="column in amountColumns"
          :key="column.key"
          :label="column.label"
          min-width="112"
          align="right"
        >
          <template #default="{ row }">
            <div class="amount-pair">
              <div>{{ cellAmount(row, "official", column.key) }}</div>
              <div>{{ cellAmount(row, "local", column.key) }}</div>
            </div>
          </template>
        </el-table-column>
        <el-table-column v-if="showActions" label="操作" width="145" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.owner !== 'bank' && (row.owner !== 'group' || !row.abnormal)"
              link
              type="primary"
              @click="viewing = row"
              >查看</el-button
            >
            <el-button
              v-if="row.owner === 'group' && row.abnormal"
              link
              type="primary"
              :disabled="busy || !row.localTickets.length"
              @click="startEdit(row)"
              >修改</el-button
            >
            <el-button
              v-if="row.owner === 'group' && row.abnormal"
              link
              :type="row.marked ? 'default' : 'danger'"
              :disabled="busy || !row.markable"
              @click="markOrder(row)"
            >
              {{ row.marked ? "取消标记" : "标记异常" }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        :current-page="page"
        :page-size="data.pageSize"
        :total="data.total"
        :disabled="busy"
        layout="total, prev, pager, next"
        class="pagination"
        @current-change="selectPage"
      />
    </section>
  </el-card>
  <el-dialog :model-value="Boolean(viewing)" title="查看对账记录" @close="viewing = undefined">
    <el-descriptions v-if="viewing" :column="1" border>
      <el-descriptions-item label="订单号">{{ viewing.sequenceNo }}</el-descriptions-item>
      <el-descriptions-item label="归属方">{{
        viewing.owner ? settlementOwnerLabels[viewing.owner] : "待归属"
      }}</el-descriptions-item>
      <el-descriptions-item label="交易类型">{{ typeLabels[viewing.kind] }}</el-descriptions-item>
      <el-descriptions-item label="12306 记录">{{ amountSummary(viewing, "official") }}</el-descriptions-item>
      <el-descriptions-item label="系统记录">{{ amountSummary(viewing, "local") }}</el-descriptions-item>
    </el-descriptions>
  </el-dialog>
  <el-dialog :model-value="Boolean(edit)" title="修改系统订单金额" @close="edit = undefined">
    <el-form v-if="edit" label-width="105px" :disabled="busy">
      <el-form-item label="车票">
        <el-select v-model="ticketNo" @change="fillAmount">
          <el-option
            v-for="ticket in edit.localTickets"
            :key="ticket.ticketNo"
            :label="ticket.ticketNo"
            :value="ticket.ticketNo"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="金额字段">
        <el-select v-model="field" @change="fillAmount">
          <el-option v-for="(label, key) in editAmounts" :key="key" :label="label" :value="key" />
        </el-select>
      </el-form-item>
      <el-form-item label="金额（分）"><el-input-number v-model="amountFen" :precision="0" /></el-form-item>
    </el-form>
    <template #footer>
      <el-button :disabled="busy" @click="edit = undefined">取消</el-button>
      <el-button type="primary" :loading="busy" :disabled="!Number.isSafeInteger(amountFen)" @click="saveEdit"
        >保存</el-button
      >
    </template>
  </el-dialog>
</template>

<style scoped>
.notice {
  margin-bottom: 16px;
}
.difference {
  color: var(--el-color-danger);
}
.pagination {
  margin-top: 16px;
  justify-content: flex-end;
}
.amount-pair > div {
  min-height: 26px;
  line-height: 26px;
}
.amount-pair > div + div {
  border-top: 1px solid var(--el-border-color-lighter);
}
</style>
