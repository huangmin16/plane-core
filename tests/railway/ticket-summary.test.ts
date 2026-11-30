import { expect, it } from "vitest"
import { compareSummary, summaryFields } from "../../src/api/railway/ticket-summary"
it("净额相等但票数不同仍异常，缺失字段待对账", () => {
  const values = Object.fromEntries(Object.keys(summaryFields).map((key) => [key, 0]))
  expect(compareSummary({ date: "20261001", official: values, local: values, complete: true }).status).toBe("核对正常")
  expect(
    compareSummary({ date: "20261001", official: values, local: { ...values, ticketSaleSum: 1 }, complete: true })
      .status
  ).toBe("核对异常")
  expect(compareSummary({ date: "20261001", official: values, complete: true }).status).toBe("待对账")
})

it("演示日账净票款为正且重复查询不重复添加明细", async () => {
  const { demoSettlementMonth } = await import("../../src/api/railway/demo")
  const days = demoSettlementMonth("202610")
  for (const { snapshot } of days) {
    const net = snapshot.official.reduce(
      (sum, line) =>
        sum +
        (line.kind === "sale"
          ? Number(line.fields.ticketPrice)
          : line.kind === "refund"
            ? -Number(line.fields.returnTotal)
            : Number(line.fields.resignCost) - Number(line.fields.ticketPrice)),
      0
    )
    expect(net).toBeGreaterThan(0)
  }
  const count = days[0].snapshot.official.length
  expect(demoSettlementMonth("202610")[0].snapshot.official).toHaveLength(count)
})
