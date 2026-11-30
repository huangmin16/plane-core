<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from "vue"
import { ElCard, ElMessageBox } from "element-plus"
import { queryAccountMonth, railwayDemo, railwayGateway, type RailwayCommand } from "@/api/railway/gateway"
import {
  compareSnapshot,
  differenceLabels,
  railwayPages,
  shanghaiDate,
  type AccountMonthData,
  type CheckPage,
  type DayData,
  type RailwayPage,
  type Row,
  type TicketLine
} from "@/api/railway/reconciliation"
import AccountDailyCosts from "./AccountDailyCosts.vue"
import BalanceWaterBall from "./BalanceWaterBall.vue"
import DayTable from "./DayTable.vue"
import ApiFees from "./ApiFees.vue"
import InvoiceDay from "./InvoiceDay.vue"
import SettlementMonth from "./SettlementMonth.vue"
import ServiceSettlementMonth from "./ServiceSettlementMonth.vue"

const { page } = defineProps<{ page: RailwayPage }>()
const date = ref(shanghaiDate(new Date(Date.now() - 86400000)))
const month = ref(shanghaiDate().slice(0, 6))
const prepayment = shallowRef<AccountMonthData>()
const snapshot = shallowRef<DayData[RailwayPage]>()
const busy = ref(false)
const error = ref("")
const receipt = ref("")
const tablePage = ref(1)
const payment = ref(false)
const paymentForm = ref({ amountFen: undefined as number | undefined, note: "" })

const invoices = computed(() => (page === "invoices" ? (snapshot.value as DayData["invoices"] | undefined) : undefined))
const checkPage = computed<CheckPage | undefined>(() =>
  page === "orders" || page === "service-fees" ? page : undefined
)
const check = computed(() => (checkPage.value ? (snapshot.value as DayData[CheckPage] | undefined) : undefined))

const identityColumns = { sequenceNo: "订单号", ticketNo: "票号" }
const fieldLabels: Record<string, string> = {
  ticketPrice: "票价",
  returnTotal: "退款总额",
  returnCost: "退票手续费",
  resignTicketNo: "改签票号",
  resignTicketPrice: "改签票价",
  resignTotal: "改签退款",
  resignCost: "改签手续费",
  actualPayment: "实收实付",
  serviceFee: "服务费",
  ticketStatus: "车票状态",
  trainCode: "车次",
  fromStation: "出发站",
  toStation: "到达站",
  departureDate: "出发日期"
}
function displayFields(line: TicketLine | undefined, fields: string[]) {
  return line ? fields.map((field) => `${fieldLabels[field] ?? field} ${line.fields[field] ?? "—"}`).join(" / ") : "—"
}
const comparison = computed(() => (check.value && checkPage.value ? compareSnapshot(checkPage.value, check.value) : []))
const comparisonRows = computed<Row[]>(() =>
  comparison.value.map(({ official, local, fields, code }) => {
    const line = (official ?? local)!
    const visible = fields.length ? fields : Object.keys(line.fields).filter((field) => field in fieldLabels)
    return {
      sequenceNo: line.sequenceNo,
      ticketNo: line.ticketNo,
      status: code ? differenceLabels[code] : "一致",
      railway: displayFields(official, visible),
      local: displayFields(local, visible)
    }
  })
)
const differenceCount = computed(() => comparison.value.filter((item) => item.code).length)
const feedback = computed(() => {
  if (
    page !== "service-fees" ||
    !check.value?.complete ||
    !comparison.value.length ||
    date.value >= shanghaiDate() ||
    check.value.feedback
  )
    return
  const result = differenceCount.value ? "1" : "2"
  return {
    type: "feedback",
    page,
    revision: check.value.revision,
    result
  } as const
})

function clear() {
  snapshot.value = undefined
  prepayment.value = undefined
  tablePage.value = 1
  error.value = ""
  receipt.value = ""
}
async function run(work: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ""
  try {
    await work()
  } catch (e) {
    error.value = e instanceof Error ? e.message : "操作失败"
  } finally {
    busy.value = false
  }
}
async function sendFeedback(command: RailwayCommand & { type: "feedback" }) {
  const result = await railwayGateway.command(date.value, command)
  receipt.value = result.message
  if (check.value) snapshot.value = { ...check.value, feedback: { result: command.result, message: result.message } }
}
function load() {
  return run(async () => {
    clear()
    if (page === "prepayment") {
      prepayment.value = await queryAccountMonth(month.value)
      return
    }
    const data = await railwayGateway.day(page, date.value)
    if (checkPage.value) compareSnapshot(checkPage.value, data as DayData[CheckPage])
    snapshot.value = data
    if (check.value?.feedback) receipt.value = check.value.feedback.message
  })
}
onMounted(() => {
  if (page === "prepayment" || (railwayDemo && page !== "daily-fees" && page !== "settlement")) void load()
})

function submitFeedback() {
  const command = feedback.value
  if (command) return run(() => sendFeedback(command))
}
function submit(command: RailwayCommand) {
  return run(async () => {
    if (command.type === "invoice-issue") {
      const confirmed = await ElMessageBox.confirm("确认提交该结算方的服务费开票申请？", "手动开票").then(
        () => true,
        () => false
      )
      if (!confirmed) return
    }
    const result = await railwayGateway.command(date.value, command)
    receipt.value = result.message
    if (command.type.startsWith("invoice-")) snapshot.value = await railwayGateway.day("invoices", date.value)
  })
}
function openPayment() {
  paymentForm.value = railwayDemo
    ? { amountFen: 1000000, note: "铁路商旅预付款补足" }
    : { amountFen: undefined, note: "" }
  payment.value = true
}
function remindPayment() {
  const { amountFen, note } = paymentForm.value
  if (amountFen === undefined || !Number.isSafeInteger(amountFen) || amountFen <= 0 || !note.trim()) return
  return run(async () => {
    const result = await railwayGateway.command(shanghaiDate(), {
      type: "payment-reminder",
      amountFen,
      note: note.trim()
    })
    receipt.value = result.message
    payment.value = false
  })
}
</script>

<template>
  <main class="railway-page">
    <ApiFees v-if="page === 'daily-fees'" />
    <SettlementMonth v-else-if="page === 'settlement'" />
    <ServiceSettlementMonth v-else-if="page === 'service-fees'" />
    <component :is="page === 'prepayment' ? ElCard : 'div'" v-else shadow="never">
      <component :is="page === 'prepayment' ? 'div' : ElCard" shadow="never" class="railway-search">
        <el-form inline :disabled="busy" @submit.prevent="load">
          <el-form-item v-if="page === 'prepayment'" label="账期">
            <el-date-picker v-model="month" type="month" value-format="YYYYMM" format="YYYY-MM" @change="clear" />
          </el-form-item>
          <el-form-item v-else :label="railwayPages[page].date">
            <el-date-picker v-model="date" type="date" value-format="YYYYMMDD" @change="clear" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" native-type="submit" :loading="busy" :disabled="page === 'prepayment' && !month">
              {{ checkPage ? "获取并核对" : "查询" }}
            </el-button>
          </el-form-item>
          <el-tag v-if="railwayDemo" type="warning" effect="plain">演示环境</el-tag>
        </el-form>
      </component>
      <component :is="page === 'prepayment' ? 'div' : ElCard" shadow="never">
        <el-alert v-if="error" class="notice" :title="error" type="error" :closable="false" />
        <el-alert v-if="receipt" class="notice" :title="receipt" type="success" :closable="false" />
        <el-empty
          v-if="!snapshot && !prepayment && !error"
          :description="busy ? '正在加载' : page === 'prepayment' ? '选择账期后查询' : '选择日期后查询'"
          :image-size="72"
        />

        <template v-if="prepayment">
          <div class="section-heading">
            <h3>预付款账户</h3>
            <el-button type="primary" :disabled="busy" @click="openPayment">发送报账付款提醒</el-button>
          </div>
          <BalanceWaterBall :balance="prepayment.balance" :monthly-funds="prepayment.monthlyFunds" />
          <AccountDailyCosts :costs="prepayment.dailyCosts" />
        </template>

        <template v-if="check">
          <div class="section-heading">
            <div class="check-summary">
              <strong>{{ comparison.length }} 笔明细</strong>
              <el-tag :type="differenceCount ? 'danger' : 'success'">{{ differenceCount }} 笔差异</el-tag>
              <el-tag v-if="!check.complete" type="warning">日账尚未完整</el-tag>
            </div>
            <el-button
              v-if="feedback"
              :disabled="busy"
              :type="feedback.result === '1' ? 'danger' : 'primary'"
              @click="submitFeedback"
            >
              {{ feedback.result === "1" ? "发送核对异常" : "发送核对通过" }}
            </el-button>
          </div>
          <DayTable
            v-model="tablePage"
            :rows="comparisonRows"
            :columns="{
              ...identityColumns,
              status: '核对结果',
              railway: '12306 记录',
              local: '系统记录'
            }"
          />
        </template>

        <InvoiceDay v-if="invoices" :day="invoices" :busy="busy" @command="submit" />
      </component>
    </component>
    <el-dialog v-model="payment" title="发送报账付款提醒" :close-on-click-modal="!busy" :show-close="!busy">
      <el-form :disabled="busy" label-width="120px">
        <el-form-item label="付款金额（分）">
          <el-input-number v-model="paymentForm.amountFen" :min="1" :precision="0" />
        </el-form-item>
        <el-form-item label="报账事由"><el-input v-model="paymentForm.note" type="textarea" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button :disabled="busy" @click="payment = false">取消</el-button>
        <el-button
          type="primary"
          :loading="busy"
          :disabled="!paymentForm.amountFen || !paymentForm.note.trim()"
          @click="remindPayment"
        >
          发送提醒
        </el-button>
      </template>
    </el-dialog>
  </main>
</template>

<style scoped>
.railway-page {
  padding: 24px;
}
.section-heading,
.check-summary {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.railway-page :deep(.railway-search) {
  margin-bottom: 16px;
}
.railway-page :deep(.railway-search .el-form-item) {
  margin-bottom: 0;
}
.section-heading {
  justify-content: space-between;
  margin-bottom: 12px;
}
.section-heading h3 {
  margin: 0;
}
.notice {
  margin-bottom: 16px;
}
</style>
