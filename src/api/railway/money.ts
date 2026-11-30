export function readFen(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isSafeInteger(value) ? value : undefined
  if (typeof value !== "string" || !/^-?\d+$/.test(value.trim())) return
  const fen = Number(value)
  return Number.isSafeInteger(fen) ? fen : undefined
}

const yuanFormat = new Intl.NumberFormat("zh-CN", { style: "currency", currency: "CNY" })

export function formatYuan(value: unknown) {
  const fen = readFen(value)
  return fen === undefined ? "—" : yuanFormat.format(fen / 100)
}
