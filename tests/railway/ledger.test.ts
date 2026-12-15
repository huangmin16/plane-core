import { expect, it } from "vitest"
import { isReactive } from "vue"
import { ledger, sum, calls, allocate } from "../../src/views/railway-reconciliation/ledger"

it("shares reactive monthly transactions and preserves original totals", () => {
  const month = ledger("2024-02")
  expect(isReactive(month)).toBe(true)
  expect(sum(month.bills)).toBe(29 * 91200)
  month.bills[0].local = 0
  expect(ledger("2024-02").bills[0].local).toBe(0)
  expect(sum(month.bills)).toBe(29 * 91200)
})

it("reconciles both allocation levels by API", () => {
  const rows = calls("2024 Q1")
  expect(rows).toHaveLength(91 * 3)
  for (const type of new Set(rows.map((row) => row.type))) {
    const f = allocate(rows.filter((row) => row.type === type))!
    expect(f.bankFee + f.groupFee).toBe(f.due)
    expect(f.bjFee + f.shFee).toBe(f.groupFee)
  }
  expect(allocate([])).toBeNull()
})
