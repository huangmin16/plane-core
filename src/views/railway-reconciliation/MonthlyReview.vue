<script setup lang="ts">
import { ref, computed } from "vue"
import dayjs from "dayjs"
import { ElMessageBox } from "element-plus"
import { ledger, period, money, sum, type Bill } from "./ledger"
import ReviewTable from "./ReviewTable.vue"
const props = defineProps<{ page: string }>()
const account = props.page === "prepayment",
  orders = props.page === "order-management",
  invoice = props.page === "train-invoices"
const month = period.month,
  s = ledger(month),
  all = s.bills
const tabs = account
  ? ["账户流水", "充值记录", "历史余额"]
  : orders
    ? ["账单明细", "归属待确认", "匹配异常", "每日汇总", "拉取记录"]
    : invoice
      ? ["车票跟踪", "内部对账", "历史批次"]
      : ["对账概览", "集团明细核对", "银行核对结果", "账户总额核对", "回传记录", "操作日志"]
const tab = ref(tabs[0])
const group = computed(() => all.filter((b) => b.owner === "集团")),
  bank = computed(() => all.filter((b) => b.owner === "银行"))
const pending = computed(() => all.filter((b) => !b.org)),
  diff = computed(() => group.value.filter((b) => b.amount !== b.local))
const opening = 80000000,
  charge = 5000000,
  closing = opening + charge - s.days.length * 91200
const gap = opening + charge - closing - sum(all)
const canSend = computed(() => !pending.value.length && s.bank && s.group && s.checked && !gap && !s.sent)
const batch = dayjs(month).add(2, "month").format("YYYY-MM")
function status(b: Bill) {
  if (b.type === "购票" && b.ticket.endsWith("1") && b.date.endsWith("02")) return "待出行"
  if (b.type === "改签" && b.date.endsWith("03")) return "待取得改签费发票"
  return b.type === "退票" ? "无需开票" : "已取得"
}
const eligible = (b: Bill) => s.sent && !status(b).startsWith("待")
const steps = ["发票核对", "订单核对", "账单核对", "提交", "已完成"]
const tickets = computed(() => group.value.filter((b) => b.type !== "购票" || !b.ticket.endsWith("2")))
const subjects = computed(() =>
  [...new Set(tickets.value.map((b) => b.org))]
    .map((org) => {
      const rows = tickets.value.filter(
        (b) => b.org === org && eligible(b) && (tab.value === "历史批次" ? b.step === 4 : b.step < 4)
      )
      return { org, rows, step: rows[0]?.step }
    })
    .filter((x) => x.rows.length)
)
const metrics = computed((): [string, string, number][] =>
  account
    ? [
        ["共用账户期末余额", money(closing), 2],
        ["当期充值", money(charge), 1],
        ["票款净支出", money(sum(all)), 0],
        ["当期变动", money(closing - opening), 0]
      ]
    : invoice
      ? [
          ["集团车票", String(tickets.value.length), 0],
          ["待满足条件", String(tickets.value.filter((b) => !eligible(b)).length), 0],
          ["待内部核对", String(tickets.value.filter((b) => eligible(b) && b.step < 4).length), 1],
          ["已提交", String(tickets.value.filter((b) => b.step === 4).length), 2]
        ]
      : [
          ["铁路总额", money(sum(all)), 0],
          ["集团 · " + group.value.length + " 笔", money(sum(group.value)), orders ? 0 : 1],
          ["银行 · " + bank.value.length + " 笔", money(sum(bank.value)), orders ? 0 : 2],
          ["待确认归属", pending.value.length + " 笔", orders ? 1 : 0],
          ["集团差异", diff.value.length + " 笔", orders ? 2 : 1]
        ]
)
const list = computed(() =>
  invoice
    ? tickets.value
    : orders
      ? [all, pending.value, diff.value][tabs.indexOf(tab.value)] || []
      : tab.value === "银行核对结果"
        ? bank.value
        : group.value
)
type Row = Record<string, string | number>
const rows = computed((): Row[] => {
  switch (tab.value) {
    case "账户流水": {
      let balance = opening + charge
      return [
        { 日期: month + "-01", 类型: "充值", 变动金额: money(charge), 余额: money(balance) },
        ...all.map((b) => ({
          日期: b.date,
          类型: b.type === "退票" ? "退票退款" : b.type,
          变动金额: money(-b.amount),
          余额: money((balance -= b.amount))
        }))
      ]
    }
    case "充值记录":
      return [{ 日期: month + "-01", 充值金额: money(charge) }]
    case "历史余额":
    case "账户总额核对":
      return [
        {
          期初时点: month + "-01 00:00",
          期初余额: money(opening),
          充值: money(charge),
          期末时点: dayjs(month).add(1, "month").format("YYYY-MM-01 00:00"),
          期末余额: money(closing),
          铁路总额: money(sum(all)),
          差额: money(gap)
        }
      ]
    case "拉取记录":
    case "操作日志":
      return (orders ? s.pulls : s.log).map((记录) => ({ 记录 }))
    case "每日汇总":
    case "回传记录":
      return s.days.map((date): Row => {
        const day = all.filter((b) => b.date === date)
        if (orders)
          return {
            日期: date,
            售票: 3,
            退票: 1,
            改签: 1,
            铁路总额: money(91200),
            明细合计: money(sum(day)),
            差额: money(91200 - sum(day))
          }
        return {
          订单日期: date,
          笔数: day.length,
          金额: money(sum(day)),
          批次: s.sent ? "PC" + date : "—",
          接口受理: s.sent ? "已受理" : "待发送",
          业务结果: s.sent ? "通过" : "—"
        }
      })
    case "对账概览":
      return [group.value, bank.value].map((b, i) => ({
        核对方: i ? "银行" : "集团",
        笔数: b.length,
        铁路金额: money(sum(b)),
        平台金额: i && !s.bank ? "—" : money(b.reduce((a, v) => a + v.local, 0)),
        核对结果: i ? (s.bank ? "一致" : "待提交") : diff.value.length ? "存在差异" : "一致",
        状态: (i ? s.bank : s.group) ? "已提交" : "未提交"
      }))
    case "车票跟踪":
      return list.value.map((b) => ({
        订单号: b.order,
        票号: b.ticket,
        受票主体: b.org,
        交易: b.type,
        外部账期: month,
        外部核对: s.sent ? "完成" : "待完成",
        发票: status(b),
        内部批次: eligible(b) ? batch : "—",
        进度: eligible(b) ? steps[b.step] : status(b).startsWith("待") ? status(b) : "待外部核对"
      }))
    case "内部对账":
    case "历史批次":
      return subjects.value.map((x) => ({
        内部批次: batch,
        末级受票主体: x.org,
        车票数: x.rows.length,
        订单净额: money(sum(x.rows.filter((b) => b.type !== "退票"))),
        当前步骤: steps[x.step]
      }))
    default:
      return list.value.map((b) => ({
        交易日期: b.date,
        订单号: b.order,
        票号: b.ticket,
        类型: b.type,
        铁路金额: money(b.amount),
        平台金额: b.owner === "银行" && !s.bank ? "—" : money(b.local),
        核算机构: b.org || "—",
        归属: b.owner,
        匹配状态: !b.org ? "待确认" : b.local === b.amount ? "一致" : "金额差异"
      }))
  }
})

const selected = ref<Bill>(),
  reason = ref(""),
  org = ref(""),
  visible = ref(false)
const action = computed(() =>
  ["账单明细", "归属待确认", "匹配异常", "集团明细核对", "银行核对结果", "车票跟踪"].includes(tab.value)
    ? "查看详情"
    : tab.value === "内部对账"
      ? "核对 / 提交"
      : ""
)
const stamp = () => dayjs().format("MM-DD HH:mm:ss") + " · 模拟经办人 · "
async function confirm(label: string, fn: () => void) {
  try {
    await ElMessageBox.confirm("确认模拟执行「" + label + "」？", "操作确认")
  } catch {
    return
  }
  fn()
  s.log.unshift(stamp() + label)
}
const reviewing = ref(false)
const subject = ref<{ org: string; rows: Bill[]; step: number }>()
function advance() {
  const current = subject.value
  if (!current) return
  confirm(current.org + " · " + steps[current.step] + " · " + current.rows.length + " 张", () => {
    current.rows.forEach((b) => b.step++)
    reviewing.value = false
  })
}
function open(i: number) {
  if (tab.value === "内部对账") {
    subject.value = subjects.value[i]
    reviewing.value = true
    return
  }
  selected.value = list.value[i]
  reason.value = org.value = ""
  visible.value = true
}
function repair(b: Bill) {
  const owner = org.value === "银行总部" ? "银行" : "集团"
  const label =
    b.ticket +
    " " +
    (!b.org ? "待确认 → " + owner + " " + org.value : money(b.local) + " → " + money(b.amount)) +
    " · " +
    reason.value
  confirm(label, () => {
    if (!b.org) {
      b.org = org.value
      b.owner = owner
    } else b.local = b.amount
    b.history.push(stamp() + label)
    visible.value = false
  })
}
</script>
<template>
  <div class="metrics">
    <button v-for="[name, value, index] in metrics" :key="name" @click="tab = tabs[index]">
      {{ name }}<strong>{{ value }}</strong>
    </button>
  </div>
  <template v-if="!orders && !invoice && !account">
    <el-steps simple
      ><el-step
        v-for="(label, i) in ['账单准备', '双方核对', '总额核对', '按日回传', '完成']"
        :key="label"
        :title="label"
        :status="[!pending.length, s.bank && s.group, s.checked, s.sent, s.sent][i] ? 'success' : 'wait'"
    /></el-steps>
    <div class="bar">
      <el-button
        v-if="pending.length"
        type="warning"
        plain
        @click="$router.push('/railway-reconciliation/order-management')"
        >去确认归属</el-button
      >
      <el-button
        :disabled="!!pending.length || !!diff.length || s.group"
        @click="confirm('提交集团一致结果', () => (s.group = true))"
        >提交集团结果</el-button
      >
      <el-button :disabled="!!pending.length || s.bank" @click="confirm('接收银行一致结果', () => (s.bank = true))"
        >模拟银行提交</el-button
      >
      <el-button :disabled="s.checked || !!gap" @click="confirm('复核账户差额 ' + money(gap), () => (s.checked = true))"
        >复核总额</el-button
      >
      <el-button
        type="primary"
        :disabled="!canSend"
        @click="
          confirm('按日回传并模拟全部通过', () => {
            s.sent = true
            tab = '回传记录'
          })
        "
        >按日回传</el-button
      >
      <el-button v-if="s.sent" @click="$router.push('/railway-reconciliation/train-invoices')">进入内部核对</el-button>
    </div></template
  >
  <el-button
    v-if="orders"
    @click="confirm('重新拉取并去重', () => s.pulls.unshift(stamp() + '重新拉取 · 无新增，保留归属'))"
    >重新拉取账单</el-button
  >
  <el-alert
    v-if="invoice"
    :closable="false"
    :title="'本外部账期示例在次月满足条件，内部批次为 ' + batch + '。未满足条件的车票继续跟踪。'"
  />
  <el-tabs v-model="tab"><el-tab-pane v-for="t in tabs" :key="t" :name="t" :label="t" /></el-tabs>
  <div v-if="tab === '账户总额核对'" class="bar">
    期初余额 ＋ 充值 − 期末余额 − 铁路总额 ＝ {{ money(gap) }}
    <el-button link type="primary" @click="$router.push('/railway-reconciliation/prepayment')"
      >查看共用账户流水</el-button
    >
  </div>
  <ReviewTable :key="tab" :rows="rows" :action="action" @open="open" />
  <el-drawer v-model="visible" title="交易详情与处理记录" size="min(480px,100%)">
    <template v-if="selected">
      <el-descriptions :column="1" border>
        <el-descriptions-item label="订单">{{ selected.order }} · {{ selected.ticket }}</el-descriptions-item>
        <el-descriptions-item label="铁路原始金额">{{ money(selected.amount) }}</el-descriptions-item>
        <el-descriptions-item label="核算机构">{{ selected.org || "未匹配" }}</el-descriptions-item>
        <el-descriptions-item v-if="selected.type === '改签'" label="原票号"
          >{{ selected.ticket }}-原</el-descriptions-item
        >
        <el-descriptions-item v-if="invoice" label="发票"
          >{{ status(selected) }} · {{ eligible(selected) ? batch : "待满足条件" }}</el-descriptions-item
        >
      </el-descriptions>
      <template v-if="!selected.org || (selected.owner === '集团' && selected.amount !== selected.local)">
        <el-select v-if="!selected.org" v-model="org" placeholder="选择核算机构并确定归属"
          ><el-option v-for="o in ['银行总部', '集团总部', '北京分公司']" :key="o" :value="o"
        /></el-select>
        <p v-else>集团记录 {{ money(selected.local) }} → {{ money(selected.amount) }}</p>
        <el-input type="textarea" v-model="reason" placeholder="填写处理原因" />
        <el-button type="primary" :disabled="!reason.trim() || (!selected.org && !org)" @click="repair(selected)">{{
          selected.org ? "修正集团记录" : "确认归属"
        }}</el-button>
      </template>
      <p v-for="h in selected.history" :key="h">{{ h }}</p>
    </template></el-drawer
  >
  <el-drawer v-model="reviewing" size="80%" title="受票主体核对">
    <template v-if="subject">
      <h3>{{ subject.org }} · {{ batch }}</h3>
      <el-steps simple :active="subject.step"><el-step v-for="step in steps" :key="step" :title="step" /></el-steps>
      <ReviewTable
        :key="subject.org + subject.step"
        :rows="
          subject.rows.map((b) => ({
            票号: b.ticket,
            类型: b.type,
            发票抬头: b.type === '退票' ? '无需开票' : b.org,
            发票金额: money(b.type === '退票' ? 0 : b.amount),
            订单净额: money(b.type === '退票' ? 0 : b.local),
            铁路交易额: money(b.amount),
            外部核对: '已完成'
          }))
        "
      />
      <el-button type="primary" @click="advance">确认{{ steps[subject.step] }}</el-button>
    </template></el-drawer
  >
</template>
