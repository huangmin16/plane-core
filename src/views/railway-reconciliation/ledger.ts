import { reactive } from "vue"
import dayjs from "dayjs"
export const money = (fen: number) =>
  "¥" + (fen / 100).toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const period = reactive({ month: dayjs().subtract(1, "month").format("YYYY-MM") })
function createMonth(month: string) {
  const days = Array.from(
    { length: dayjs(month).daysInMonth() },
    (_, i) => month + "-" + String(i + 1).padStart(2, "0")
  )
  const bills = days.flatMap((date, i) =>
    [32000, 18000, -18000, 4200, 55000].map((amount, j) => ({
      date,
      order: "E" + date.replace(/-/g, "") + Math.floor(j / 2),
      ticket: "T" + date.replace(/-/g, "") + [1, 2, 2, 3, 4][j],
      type: ["购票", "购票", "退票", "改签", "购票"][j],
      amount,
      local: amount + (i === 0 && j === 0 ? 2000 : 0),
      owner: j === 4 ? "银行" : i === 0 && j === 3 ? "待确认" : "集团",
      org: j === 4 ? "银行总部" : i === 0 && j === 3 ? "" : j === 0 ? "集团总部" : "北京分公司",
      history: [] as string[],
      step: 0
    }))
  )
  return {
    days,
    bills,
    bank: false,
    group: false,
    checked: false,
    sent: false,
    pulls: [days[days.length - 1] + " 次日 · 首次拉取"],
    log: [] as string[]
  }
}
export type Bill = ReturnType<typeof createMonth>["bills"][number]
const months = reactive<Record<string, ReturnType<typeof createMonth>>>({})
export function ledger(month: string) {
  months[month] ??= createMonth(month)
  return months[month]
}
export const sum = (rows: Bill[]) => rows.reduce((a, b) => a + b.amount, 0)
export function calls(quarter: string) {
  const start = dayjs(quarter.slice(0, 4) + "-01-01").add((Number(quarter.slice(-1)) - 1) * 3, "month")
  return Array.from({ length: start.add(3, "month").diff(start, "day") }, (_, i) =>
    ["余票查询", "票价查询", "经停站查询"].map((type, j) => {
      const bank = (j + 1) * 100 + i,
        beijing = 400 + i,
        shanghai = 300 + j * 30
      const group = beijing + shanghai,
        delta = i % 7 === 0 ? j + 1 : 0
      return {
        date: start.add(i, "day").format("YYYY-MM-DD"),
        type,
        bank,
        group,
        beijing,
        shanghai,
        delta,
        official: group + bank + delta
      }
    })
  ).flat()
}
export function allocate(rows: ReturnType<typeof calls>) {
  const total = (key: "bank" | "group" | "official" | "beijing") => rows.reduce((a, b) => a + b[key], 0)
  const bank = total("bank"),
    group = total("group"),
    effective = total("official"),
    credit = Math.min(1000, effective),
    due = (effective - credit) * 5
  if (!group) return null
  const bankFee = Math.round((due * bank) / (bank + group)),
    groupFee = due - bankFee
  const bj = total("beijing"),
    bjFee = Math.round((groupFee * bj) / group)
  return { bank, group, effective, credit, due, bankFee, groupFee, bj, bjFee, shFee: groupFee - bjFee }
}
