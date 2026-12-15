<script setup lang="ts">
import { defineAsyncComponent, ref } from "vue"
import { railwayDemo } from "@/api/railway/gateway"
import { period } from "./ledger"
import MonthlyReview from "./MonthlyReview.vue"
import FeeReview from "./FeeReview.vue"
defineProps<{ page: string; title: string }>()
const preview = ref(railwayDemo)
const legacy: Record<string, ReturnType<typeof defineAsyncComponent>> = {
  "order-management": defineAsyncComponent(() => import("./OrderManagement.vue")),
  "traffic-fees": defineAsyncComponent(() => import("./TrafficFees.vue")),
  "train-invoices": defineAsyncComponent(() => import("./TrainInvoiceQuery.vue"))
}
const original = defineAsyncComponent(() => import("./index.vue"))
</script>
<template>
  <main class="rail-review">
    <div class="bar">
      <h2>{{ title }}</h2>
      <el-tag v-if="preview" type="warning">模拟数据 · 刷新后重置，不向外部提交</el-tag>
      <el-button link type="primary" @click="preview = !preview">{{
        preview ? "切换原业务页面" : "预览新版模拟流程"
      }}</el-button>
    </div>
    <component v-if="!preview" :is="legacy[page] || original" :key="page" v-bind="legacy[page] ? {} : { page }" />
    <FeeReview v-else-if="page.endsWith('fees')" :key="page" :daily="page === 'daily-fees'" />
    <template v-else>
      <div class="bar">
        外部账期 <el-date-picker v-model="period.month" type="month" value-format="YYYY-MM" :clearable="false" />
      </div>
      <MonthlyReview :key="page + period.month" :page="page" />
    </template>
  </main>
</template>
<style lang="scss">
.rail-review {
  margin: 18px;
  padding: 22px;
  background: var(--el-bg-color);
  border-radius: 10px;
  font-variant-numeric: tabular-nums;
  .bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
  }
  h2 {
    margin: 0 auto 0 0;
    font-size: 20px;
  }
  .metrics {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(165px, 1fr));
    gap: 14px;
    margin: 18px 0;
  }
  .metrics button {
    background: var(--el-fill-color-light);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
    text-align: left;
    padding: 18px;
    color: var(--el-text-color-secondary);
    cursor: pointer;
  }
  .metrics button:hover {
    border-color: var(--el-color-primary);
  }
  strong {
    display: block;
    color: var(--el-text-color-primary);
    font-size: 21px;
    margin-top: 8px;
  }
  .warn {
    color: var(--el-color-warning-dark-2);
  }
  .ok {
    color: var(--el-color-success-dark-2);
  }
  .el-pagination {
    margin: 16px 0;
    justify-content: flex-end;
  }
  .el-alert,
  .el-steps,
  .el-descriptions,
  .el-textarea {
    margin-bottom: 16px;
  }
  .el-drawer .el-select {
    margin-bottom: 12px;
  }
}
</style>
