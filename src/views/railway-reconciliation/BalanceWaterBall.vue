<script setup lang="ts">
import { computed } from "vue"
import { formatYuan, readFen } from "@/api/railway/money"
import type { Row } from "@/api/railway/reconciliation"

const { balance, totalDepositedFen } = defineProps<{ balance: Row; totalDepositedFen?: number }>()
const ratio = computed(() => {
  const cash = readFen(balance.realTimeCash)
  const total = readFen(totalDepositedFen)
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
        <span>余额占比</span>
      </div>
    </div>
    <dl class="balance-values">
      <div class="primary-amount">
        <dt>实时余额</dt>
        <dd>{{ formatYuan(balance.realTimeCash) }}</dd>
      </div>
      <div>
        <dt>总金额（累计充值）</dt>
        <dd>{{ formatYuan(totalDepositedFen) }}</dd>
      </div>
      <div>
        <dt>候补冻结金额</dt>
        <dd>{{ formatYuan(balance.frozenAmount) }}</dd>
      </div>
      <div>
        <dt>余额采集时间</dt>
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
  background: var(--el-color-primary-light-9);
  isolation: isolate;
}
.water {
  position: absolute;
  inset: auto 0 0;
  height: var(--level);
  background: linear-gradient(var(--el-color-primary-light-3), var(--el-color-primary));
}
.water::before,
.water::after {
  position: absolute;
  inset: -8px -24px auto;
  height: 20px;
  border-radius: 46%;
  background: var(--el-color-primary-light-3);
  content: "";
  animation: drift 5s ease-in-out infinite alternate;
}
.water::after {
  inset: -11px -18px auto;
  background: var(--el-color-primary-light-5);
  opacity: 0.65;
  animation-direction: alternate-reverse;
}
.water-label {
  position: relative;
  display: grid;
  gap: 3px;
  min-width: 78px;
  padding: 8px;
  border-radius: 10px;
  background: var(--el-bg-color);
  text-align: center;
}
.water-label strong {
  color: var(--el-text-color-primary);
  font-size: 22px;
  font-variant-numeric: tabular-nums;
}
.water-label span,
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
    transform: translateX(-12px) rotate(-3deg);
  }
  to {
    transform: translateX(12px) rotate(3deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .water::before,
  .water::after {
    animation: none;
  }
}
</style>
