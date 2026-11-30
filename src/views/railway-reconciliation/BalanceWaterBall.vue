<script setup lang="ts">
import { computed } from "vue"
import { formatYuan, readFen } from "@/api/railway/money"
import type { Row } from "@/api/railway/reconciliation"

const { balance, monthlyFunds } = defineProps<{
  balance: Row
  monthlyFunds?: { openingBalanceFen: number; rechargedFen: number }
}>()
const monthlyTotalFen = computed(() => {
  const opening = readFen(monthlyFunds?.openingBalanceFen)
  const recharged = readFen(monthlyFunds?.rechargedFen)
  if (opening === undefined || recharged === undefined) return
  const total = opening + recharged
  return Number.isSafeInteger(total) ? total : undefined
})
const ratio = computed(() => {
  const cash = readFen(balance.realTimeCash)
  const total = readFen(monthlyTotalFen.value)
  return cash !== undefined && total !== undefined && total > 0 ? cash / total : undefined
})
const percentage = new Intl.NumberFormat("zh-CN", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1
})
const label = computed(() => (ratio.value === undefined ? "—" : percentage.format(ratio.value)))
const level = computed(() => Math.min(1, Math.max(0, ratio.value ?? 0)) * 100 + "%")
const capturedAt = computed(() => {
  const timestamp = String(balance.realDateTime ?? "")
  return timestamp.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, "$1-$2-$3 $4:$5:$6") || "—"
})
</script>

<template>
  <section class="balance-card" aria-label="预付款余额">
    <div class="water-ball" :style="{ '--level': level }">
      <div v-if="ratio !== undefined && ratio > 0" class="water" aria-hidden="true" />
      <div class="water-label">
        <strong>{{ label }}</strong>
      </div>
    </div>
    <dl class="balance-values">
      <div class="primary-amount">
        <dt>实时余额</dt>
        <dd>{{ formatYuan(balance.realTimeCash) }}</dd>
      </div>
      <div>
        <dt>本月可用总额（月初余额＋本月充值）</dt>
        <dd>{{ formatYuan(monthlyTotalFen) }}</dd>
      </div>
      <div>
        <dt>候补冻结金额</dt>
        <dd>{{ formatYuan(balance.frozenAmount) }}</dd>
      </div>
      <div>
        <dt>一级告警阈值</dt>
        <dd>{{ formatYuan(balance.firstThresholdValue) }}</dd>
      </div>
      <div>
        <dt>二级告警阈值</dt>
        <dd>{{ formatYuan(balance.secondThresholdValue) }}</dd>
      </div>
      <div>
        <dt>余额更新时间</dt>
        <dd>{{ capturedAt }}</dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.balance-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 24px 40px;
  padding: 24px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 12px;
  background: var(--el-bg-color);
}
.water-ball {
  position: relative;
  display: grid;
  place-items: center;
  flex: 0 0 148px;
  height: 148px;
  overflow: hidden;
  border: 2px solid var(--el-color-primary-light-5);
  border-radius: 50%;
  background: #fff;
  isolation: isolate;
}
.water {
  position: absolute;
  inset: auto 0 0;
  height: var(--level);
  transition: height 1.2s ease;
  background: linear-gradient(var(--el-color-primary-light-3), var(--el-color-primary));
}
.water::before,
.water::after {
  position: absolute;
  width: 296px;
  height: 296px;
  left: 50%;
  top: 0;
  border-radius: 43%;
  background: var(--el-color-primary-light-3);
  content: "";
  transform-origin: center;
  animation: drift 6s linear infinite;
}
.water::after {
  top: -4px;
  border-radius: 40%;
  background: var(--el-color-primary-light-5);
  opacity: 0.55;
  animation: drift 9s linear infinite reverse;
}
.water-label {
  position: relative;
  display: grid;
  gap: 3px;
  min-width: 78px;
  padding: 8px;
  border-radius: 10px;
  text-align: center;
}
.water-label strong {
  color: var(--el-text-color-primary);
  font-size: 22px;
  font-variant-numeric: tabular-nums;
}
.balance-values dt {
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
.balance-values {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  flex: 1 1 340px;
  gap: 14px 24px;
  margin: 0;
}
.primary-amount {
  grid-column: 1 / -1;
}
.balance-values dd {
  margin: 6px 0 0;
  color: var(--el-text-color-primary);
  font-size: 16px;
  font-variant-numeric: tabular-nums;
}
.primary-amount dd {
  font-size: 28px;
  font-weight: 650;
}
@keyframes drift {
  from {
    transform: translate(-50%, -94%) rotate(0deg);
  }
  to {
    transform: translate(-50%, -94%) rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .water::before,
  .water::after {
    animation: none;
  }
}
</style>
