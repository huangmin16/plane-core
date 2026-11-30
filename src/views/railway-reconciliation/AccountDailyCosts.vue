<script setup lang="ts">
import { computed } from "vue"
import { formatYuan } from "@/api/railway/money"
import type { AccountMonthData } from "@/api/railway/reconciliation"
import DayTable from "./DayTable.vue"

const { costs } = defineProps<{ costs: AccountMonthData["dailyCosts"] }>()
const columns = {
  date: "对账日期",
  accountCash: "当日余额",
  total: "当日花费总额",
  booking: "预订票款",
  refund: "退订退款",
  refundFee: "退订手续费",
  changeFee: "改签手续费",
  ticket: "票款净额",
  service: "出票服务费",
  api: "API 服务费",
  orderCount: "当日订单数"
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
      orderCount: day.orderCount === undefined ? "—" : day.orderCount + " 单",
      booking: formatYuan(day.bookingFen),
      refund: formatYuan(day.refundFen),
      refundFee: formatYuan(day.refundFeeFen),
      changeFee: formatYuan(day.changeFeeFen),
      ticket: formatYuan(day.ticketFen),
      service: formatYuan(day.serviceFen),
      api: formatFractionalYuan(day.apiFen),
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
