<script setup lang="ts">
import { computed, ref, reactive } from "vue"
import { ElMessageBox } from "element-plus"
import { calls, allocate, money, period } from "./ledger"
import ReviewTable from "./ReviewTable.vue"
defineProps<{ daily: boolean }>()
const quarters = Array.from({ length: 12 }, (_, i) => {
  const n = Number(period.month.slice(0, 4)) * 4 + Math.floor((Number(period.month.slice(-2)) - 1) / 3) - i
  return Math.floor(n / 4) + " Q" + ((n % 4) + 1)
})
const quarter = ref(quarters[0]),
  tab = ref(0)
const confirmed = reactive(new Set<string>())
const data = computed(() => calls(quarter.value))
const types = computed(() => [...new Set(data.value.map((r) => r.type))])
const pct = (a: number, b: number) => (b ? ((a * 100) / b).toFixed(3) + "%" : "—")
const fees = computed(() =>
  types.value.map((type) => {
    const rows = data.value.filter((r) => r.type === type)
    return { type, fee: allocate(rows), delta: rows.reduce((s, r) => s + r.delta, 0) }
  })
)
const valid = computed(() =>
  fees.value.every(({ fee: f }) => f && f.bankFee + f.groupFee === f.due && f.bjFee + f.shFee === f.groupFee)
)
const totals = computed(() =>
  fees.value.reduce(
    (s, { fee: f, delta }) => {
      if (f) {
        s.due += f.due
        s.bank += f.bankFee
        s.group += f.groupFee
        s.units += f.shFee + f.bjFee
        s.official += f.effective
        s.delta += delta
      }
      return s
    },
    { due: 0, bank: 0, group: 0, units: 0, official: 0, delta: 0 }
  )
)
const details = computed(() =>
  data.value.map((r) => ({
    日期: r.date,
    接口: r.type,
    铁路次数: r.official,
    平台次数: r.bank + r.group,
    集团: r.group,
    银行: r.bank,
    差额: r.delta,
    差异率: pct(r.delta, r.official)
  }))
)
const groups = computed(() =>
  fees.value.flatMap(({ type, fee: f, delta }) =>
    f
      ? [
          {
            接口: type,
            铁路次数: f.effective,
            平台次数: f.bank + f.group,
            集团: f.group,
            银行: f.bank,
            差额: delta,
            差异率: pct(delta, f.effective)
          }
        ]
      : []
  )
)
const bills = computed(() =>
  fees.value.flatMap(({ type, fee: f }) =>
    f
      ? [
          {
            接口: type,
            有效次数: f.effective,
            周期抵扣: f.credit,
            计费次数: f.effective - f.credit,
            单价: "¥0.05",
            应付: money(f.due)
          }
        ]
      : []
  )
)
const split = computed(() =>
  fees.value.flatMap(({ type, fee: f }) =>
    f
      ? [
          {
            接口: type,
            应付: money(f.due),
            银行次数: f.bank,
            集团次数: f.group,
            银行占比: pct(f.bank, f.bank + f.group),
            集团占比: pct(f.group, f.bank + f.group),
            银行承担: money(f.bankFee),
            集团承担: money(f.groupFee),
            差额: money(f.due - f.bankFee - f.groupFee)
          }
        ]
      : []
  )
)
const units = computed(() =>
  fees.value.flatMap(({ type, fee: f }) =>
    f
      ? ["北京分公司", "上海子公司"].map((单位, i) => ({
          接口: type,
          单位,
          次数: i ? f.group - f.bj : f.bj,
          占比: pct(i ? f.group - f.bj : f.bj, f.group),
          分摊金额: money(i ? f.shFee : f.bjFee)
        }))
      : []
  )
)
const summary = computed(() =>
  ["银行", "北京分公司", "上海子公司", "合计"].map((单位, i) => {
    let total = 0
    const row: Record<string, string> = { 单位 }
    for (const { type, fee: f } of fees.value)
      if (f) {
        const v = [f.bankFee, f.bjFee, f.shFee, f.due][i]
        row[type] = money(v)
        total += v
      }
    return { ...row, 合计: money(total) }
  })
)
async function submit() {
  const q = quarter.value
  try {
    await ElMessageBox.confirm("确认模拟提交 " + q + " 的分摊结果？")
    confirmed.add(q)
  } catch {
    return
  }
}
</script>
<template>
  <div class="bar">
    季度
    <el-select v-model="quarter" style="width: 160px"
      ><el-option v-for="q in quarters" :key="q" :value="q"
    /></el-select>
    <el-tag v-if="!daily">{{ confirmed.has(quarter) ? "已确认" : "待确认" }}</el-tag>
  </div>
  <div class="metrics">
    <button
      v-for="(v, k, i) in daily
        ? {
            铁路次数: totals.official,
            平台次数: totals.official - totals.delta,
            差额: totals.delta,
            差异率: pct(totals.delta, totals.official)
          }
        : {
            季度应付: money(totals.due),
            银行承担: money(totals.bank),
            集团承担: money(totals.group),
            汇总差额: money(totals.due - totals.bank - totals.units)
          }"
      :key="k"
      @click="tab = daily ? i % 2 : i"
    >
      {{ k }}<strong>{{ v }}</strong>
    </button>
  </div>
  <el-alert
    :closable="false"
    :title="
      daily
        ? '费用以铁路统计为准，差额为铁路次数减平台次数。'
        : '模拟按接口分别分摊，金额取整至分，余数计入集团及末行单位。正式尾差规则待确认。'
    "
  />
  <el-tabs v-model="tab"
    ><el-tab-pane
      v-for="(t, i) in daily
        ? ['每日明细', '接口汇总']
        : ['季度计费明细', '集团与银行分摊', '集团内部分摊', '分摊汇总']"
      :key="t"
      :name="i"
      :label="t"
  /></el-tabs>
  <ReviewTable :key="quarter + tab" :rows="daily ? (tab ? groups : details) : [bills, split, units, summary][tab]" />
  <div v-if="!daily && tab === 3" class="bar">
    {{ valid ? "逐类校验通过 · 银行与各单位合计 " + money(totals.bank + totals.units) : "存在未分摊项目，请复核" }}
    <el-button type="primary" :disabled="!valid || confirmed.has(quarter)" @click="submit">确认季度核对结果</el-button>
  </div>
</template>
