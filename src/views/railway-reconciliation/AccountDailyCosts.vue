<script setup lang="ts">
import { computed } from "vue"
import { formatYuan } from "@/api/railway/money"
import type { AccountMonthData } from "@/api/railway/reconciliation"
import DayTable from "./DayTable.vue"

const { costs } = defineProps<{ costs: AccountMonthData["dailyCosts"] }>()
const columns = {
  date: "结账日期",
  accountCash: "当日余额",
  total: "当日花费总额",
  booking: "预订票款",
  refund: "退订退款",
  refundFee: "退订手续费",
  changeFee: "改签手续费",
  resignOldTicket: "改签原票总额",
  ticket: "票款净额",
  service: "出票服务费",
  api: "API 服务费",
  ticketStatus: "票款对账状态",
  serviceStatus: "出票服务费结算状态",
  ticketSaleCount: "售票总数",
  ticketReturnCount: "退票总数",
  ticketResignCount: "改签票总数"
}
const ticketStatuses: Record<string, string> = {
  "0": "待核对",
  "1": "核对失败",
  "2": "核对成功"
}
const serviceStatuses: Record<string, string> = {
  "0": "待核对",
  "1": "核对失败",
  "2": "核对成功",
  "3": "已转账",
  "4": "已收款"
}
const fractionalYuan = new Intl.NumberFormat("zh-CN", {
  style: "currency",
  currency: "CNY",
  minimumFractionDigits: 2,
  maximumFractionDigits: 6
})
function formatFractionalYuan(fen?: number) {
  return fen !== undefined && Number.isFinite(fen) ? fractionalYuan.format(fen / 100) : "—"
}

function totalSpending({ ticketFen, serviceFen, apiFen }: AccountMonthData["dailyCosts"][number]) {
  if (typeof ticketFen !== "number" || typeof serviceFen !== "number" || typeof apiFen !== "number") return
  return ticketFen + serviceFen + apiFen
}

const rows = computed(() =>
  [...costs]
    .sort((left, right) => right.date.localeCompare(left.date))
    .map((day) => ({
      date: day.date.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3"),
      ticketSaleCount: day.ticketSaleCount ?? "—",
      ticketReturnCount: day.ticketReturnCount ?? "—",
      ticketResignCount: day.ticketResignCount ?? "—",
      resignOldTicket: formatYuan(day.resignOldTicketFen),
      booking: formatYuan(day.bookingFen),
      refund: formatYuan(day.refundFen),
      refundFee: formatYuan(day.refundFeeFen),
      changeFee: formatYuan(day.changeFeeFen),
      ticket: formatYuan(day.ticketFen),
      service: formatYuan(day.serviceFen),
      api: formatFractionalYuan(day.apiFen),
      ticketStatus: day.ticketStatisticsFlags?.map((flag) => ticketStatuses[flag] ?? "未知状态").join("、") || "—",
      serviceStatus: day.serviceStatisticsFlags?.map((flag) => serviceStatuses[flag] ?? "未知状态").join("、") || "—",
      total: formatFractionalYuan(totalSpending(day)),
      accountCash: day.accountCash ?? "—"
    }))
)
</script>

<template>
  <section class="day-costs">
    <h3>费用明细</h3>
    <DayTable :rows="rows" :columns="columns" />
  </section>
</template>

<style scoped>
.day-costs {
  margin: 24px 0;
}
h3 {
  margin: 0 0 12px;
}
</style>
