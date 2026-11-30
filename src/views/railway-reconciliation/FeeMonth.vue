<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from "vue"
import { queryFeeMonth, railwayDemo } from "@/api/railway/gateway"
import { shanghaiDate, type FeeMonthData, type Row } from "@/api/railway/reconciliation"
import DayTable from "./DayTable.vue"

const month = ref(shanghaiDate().slice(0, 6))
const data = shallowRef<FeeMonthData>()
const loading = ref(false)
const error = ref("")

const serviceAmounts = { serviceFee: "单价（分）", serviceNumTotal: "收费次数", serviceFeeTotal: "服务费总额（分）" }
const dailyColumns = {
  statisticsDate: "对账日期",
  statisticsDetailDate: "订单日期",
  ...serviceAmounts,
  statisticsFlag: "结算状态"
}
const periodDates = { statisticsDate: "对账日期", statisticsPeriodStart: "账期开始", statisticsPeriodEnd: "账期结束" }
const periodColumns = { ...periodDates, ...serviceAmounts, statisticsFlag: "结算状态" }
const apiCounts = { requestSuccess: "有效请求次数", requestTotal: "总请求次数", apiCallCount: "流量调用次数" }
const apiTotalColumns = {
  ...periodDates,
  apiClass: "接口分类",
  ...apiCounts,
  deductTotalCount: "周期抵扣次数",
  realServiceFee: "实际应付服务费（分）"
}
const apiDailyColumns = {
  statisticsDate: "统计日期",
  statisticsDetailDate: "调用日期",
  apiClass: "接口分类",
  ...apiCounts,
  deductCount: "抵扣次数",
  realServiceFee: "实际应付服务费（分）"
}
const ticketColumns = { statisticsDate: "对账日期", sequenceNo: "订单号", ticketNo: "票号", serviceFee: "服务费（分）" }
const apiClasses: Record<string, string> = { "1": "基础查询", "2": "订单", "3": "财务", "4": "通知" }
const statuses: Record<string, string> = {
  "0": "待核对",
  "1": "核对失败",
  "2": "核对成功",
  "3": "已转账",
  "4": "已收款"
}

function apiRows(rows: Row[]) {
  return rows.map((row) => ({ ...row, apiClass: apiClasses[row.apiClass] ?? row.apiClass }))
}
function serviceRows(rows: Row[]) {
  return rows.map((row) => ({ ...row, statisticsFlag: statuses[row.statisticsFlag] ?? row.statisticsFlag }))
}
const tables = computed(() => {
  const result = data.value
  if (!result) return []
  return [
    { title: "服务费日总额", rows: serviceRows(result.serviceDay), columns: dailyColumns },
    { title: "服务费总额", rows: serviceRows(result.serviceTotal), columns: periodColumns },
    { title: "API 调用服务费", rows: apiRows(result.apiTotal), columns: apiTotalColumns },
    {
      title: "每笔票款服务费",
      rows: result.service.map((row) => ({ ...row.fields, sequenceNo: row.sequenceNo, ticketNo: row.ticketNo })),
      columns: ticketColumns
    },
    { title: "API 调用日统计", rows: apiRows(result.api), columns: apiDailyColumns }
  ]
})

function clear() {
  data.value = undefined
  error.value = ""
}
async function load() {
  if (loading.value || !month.value) return
  loading.value = true
  clear()
  try {
    data.value = await queryFeeMonth(month.value)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "查询失败"
  } finally {
    loading.value = false
  }
}
onMounted(() => {
  if (railwayDemo) void load()
})
</script>

<template>
  <el-card shadow="never" class="railway-search">
    <el-form inline :disabled="loading" @submit.prevent="load">
      <el-form-item label="账期">
        <el-date-picker v-model="month" type="month" value-format="YYYYMM" format="YYYY-MM" @change="clear" />
      </el-form-item>
      <el-form-item>
        <el-button native-type="submit" type="primary" :loading="loading" :disabled="!month">查询</el-button>
      </el-form-item>
      <el-tag v-if="railwayDemo" type="warning" effect="plain">演示环境</el-tag>
    </el-form>
  </el-card>
  <el-card shadow="never">
    <el-alert v-if="error" :title="error" type="error" :closable="false" class="notice" />
    <el-empty v-if="!data && !error" :description="loading ? '正在加载' : '选择账期后查询'" :image-size="72" />
    <section v-for="table in tables" :key="table.title" class="fee-section">
      <h3>{{ table.title }}</h3>
      <DayTable :rows="table.rows" :columns="table.columns" />
    </section>
  </el-card>
</template>

<style scoped>
.fee-section + .fee-section {
  margin-top: 24px;
}
.fee-section h3 {
  margin: 0 0 12px;
}
.notice {
  margin-bottom: 16px;
}
</style>
