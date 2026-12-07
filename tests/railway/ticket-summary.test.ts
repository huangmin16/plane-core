import { expect, it } from "vitest"
import { settlementMonthPage } from "../../src/api/railway/settlement-month"
import { compareSummary, summaryFields } from "../../src/api/railway/ticket-summary"
it("逐项核对集团与银行之和，净额相等但票数不同仍异常", () => {
  const values = Object.fromEntries(Object.keys(summaryFields).map((key) => [key, 0]))
  const group = { ...values, netTicketPrice: 300, ticketSaleSum: 3 }
  const bank = { ...values, netTicketPrice: 200, ticketSaleSum: 2 }
  const day = { date: "20261001", group, bank, complete: true }
  const official = { ...values, netTicketPrice: 500, ticketSaleSum: 5 }
  expect(compareSummary({ ...day, official })).toMatchObject({ status: "核对正常", differences: [] })
  expect(compareSummary({ ...day, official: { ...official, ticketSaleSum: 4 } })).toMatchObject({
    status: "核对异常",
    differences: ["ticketSaleSum"]
  })
  expect(compareSummary({ ...day, official, bank: undefined }).status).toBe("待对账")
  expect(compareSummary({ ...day, official, bank: { netTicketPrice: 200 } }).status).toBe("待对账")
  expect(
    compareSummary({
      ...day,
      official,
      officialGroup: { ...group, netTicketPrice: 250 },
      officialBank: { ...bank, netTicketPrice: 250 }
    })
  ).toMatchObject({
    status: "核对异常",
    differences: [],
    groupDifferences: ["netTicketPrice"],
    bankDifferences: ["netTicketPrice"]
  })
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

  const bankExceptions = settlementMonthPage(
    days,
    {
      month: "202610",
      kind: "all",
      page: 1,
      startDate: "20261002",
      endDate: "20261002",
      owner: "bank",
      status: "failed"
    },
    true
  )
  expect(bankExceptions.rows).toEqual([
    expect.objectContaining({
      owner: "bank",
      kind: "refund",
      official: expect.objectContaining({ returnTotal: 35000 }),
      local: expect.objectContaining({ returnTotal: 34800 }),
      markable: false
    })
  ])
})
