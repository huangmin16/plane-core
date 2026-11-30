import { monthDates, monthDays } from "./client"
import { shanghaiDate, type AccountMonthData, type DayData, type FeeMonthData, type TicketLine } from "./reconciliation"

const days = new Map<string, DayData>()

export function demoDay(date: string) {
  const existing = days.get(date)
  if (existing) return existing
  const ticket = (number: number, fields: TicketLine["fields"], kind?: TicketLine["kind"]): TicketLine => ({
    sequenceNo: `DEMO-${date}-${number}`,
    ticketNo: `T-${date}-${number}`,
    fields,
    kind
  })
  const tickets = [
    ticket(1, { trainCode: "G12", ticketPrice: 55300, serviceFee: 1200 }, "sale"),
    ticket(2, { trainCode: "G29", ticketPrice: 32800, returnTotal: 29520, returnCost: 3280 }, "refund"),
    ticket(
      3,
      {
        trainCode: "G18",
        ticketPrice: 45000,
        resignTicketNo: `T-${date}-3-R`,
        resignTicketPrice: 47000,
        resignTotal: 0,
        resignCost: 0,
        actualPayment: 2000,
        ticketPriceDiff: 2000,
        resignFee: 0
      },
      "resign"
    )
  ]
  const orders = tickets.map((line) => ({
    ...line,
    fields: {
      ...line.fields,
      ticketStatus: line.kind === "refund" ? "已退票" : line.kind === "resign" ? "已改签" : "已出票",
      fromStation: "北京南",
      toStation: "上海虹桥",
      departureDate: date
    }
  }))
  const fees = tickets.map((line) => ({ ...line, fields: { serviceFee: line.kind === "sale" ? 1200 : 800 } }))
  const hasDifference = Number(date.slice(-2)) % 2 === 0
  const localOrders = orders.map((line, index) =>
    index === 1 && hasDifference ? { ...line, fields: { ...line.fields, ticketStatus: "已出票" } } : line
  )
  const localFees = fees.map((line, index) =>
    index === 1 && hasDifference ? { ...line, fields: { serviceFee: 600 } } : line
  )
  const result: DayData = {
    prepayment: {
      balance: { realTimeCash: 24563000, frozenAmount: 32800, realDateTime: date + "093000" },
      totalDepositedFen: 32000000,
      orderCount: new Set(orders.map((order) => order.sequenceNo)).size,
      dailyCosts: { ticketFen: 27780, serviceFen: 2800, apiFen: 1000 },
      ledger: [
        {
          tradeDate: date,
          accountStartDate: date,
          accountEndDate: date,
          incomeExpenses: "2",
          tradeTotal: 27780,
          accountCash: "24563000"
        },
        {
          tradeDate: date,
          accountStartDate: date,
          accountEndDate: date,
          incomeExpenses: "1",
          tradeTotal: 1000000,
          accountCash: "24590780"
        }
      ]
    },
    settlement: {
      revision: date,
      complete: true,
      official: tickets,
      canSubmitExceptions: true,
      local: hasDifference
        ? [{ ...tickets[0], fields: { ...tickets[0].fields, ticketPrice: 55000 } }, tickets[2]]
        : tickets
    },
    "daily-fees": {
      service: fees,
      api: [
        {
          apiClass: "1",
          requestSuccess: 115,
          requestTotal: 120,
          deductCount: 15,
          apiCallCount: 100,
          realServiceFee: 1000
        }
      ]
    },
    invoices: {
      sync: { lastRunAt: date.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3") + "T02:00:00+08:00" },
      invoices: [
        {
          id: "bank",
          owner: "bank",
          ownerName: "示例银行",
          status: "issued",
          issued: { invoiceNo: "DEMO-001", title: "示例银行", taxId: "DEMO-BANK", amountFen: 2000 },
          stored: { invoiceNo: "DEMO-001", title: "示例银行", taxId: "DEMO-BANK", amountFen: 1800 }
        },
        {
          id: "branch",
          owner: "subsidiary",
          ownerName: "示例子公司",
          status: "issued",
          issued: { invoiceNo: "DEMO-002", title: "示例子公司", taxId: "DEMO-BRANCH", amountFen: 1600 },
          stored: { invoiceNo: "DEMO-002", title: "示例公司", taxId: "DEMO-BRANCH", amountFen: 1600 }
        },
        { id: "pending", owner: "subsidiary", ownerName: "第二子公司", status: "unissued" }
      ]
    },
    orders: { revision: date, complete: true, official: orders, local: localOrders },
    "service-fees": { revision: date, complete: true, official: fees, local: localFees }
  }
  days.set(date, result)
  return result
}

export function demoFeeMonth(month: string): FeeMonthData {
  const { startDate, endDate } = monthDates(month)
  const previousMonthEnd = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(4, 6)) - 1, 0))
  const previousEnd = previousMonthEnd.toISOString().slice(0, 10).replace(/-/g, "")
  const detailDate = month + "14"
  const settlementDate = month + "15"
  const { service, api } = demoDay(detailDate)["daily-fees"]
  return {
    serviceDay: [
      {
        statisticsDetailDate: previousEnd,
        statisticsDate: startDate,
        serviceFee: 800,
        serviceNumTotal: 2,
        serviceFeeTotal: 1600,
        statisticsFlag: "2"
      },
      {
        statisticsDetailDate: detailDate,
        statisticsDate: settlementDate,
        serviceFee: 800,
        serviceNumTotal: 2,
        serviceFeeTotal: 1600,
        statisticsFlag: "0"
      }
    ],
    serviceTotal: [
      {
        statisticsPeriodStart: previousEnd.slice(0, 6) + "01",
        statisticsPeriodEnd: previousEnd,
        statisticsDate: startDate,
        serviceFee: 800,
        serviceNumTotal: 48,
        serviceFeeTotal: 38400,
        statisticsFlag: "2"
      }
    ],
    apiTotal: [
      {
        apiClass: "1",
        statisticsPeriodStart: previousEnd.slice(0, 6) + "01",
        statisticsPeriodEnd: previousEnd,
        statisticsDate: startDate,
        serviceFee: 5,
        requestTotal: 3600,
        requestSuccess: 3500,
        deductTotalCount: 500,
        apiCallCount: 3000,
        realServiceFee: 15000
      }
    ],
    service: [
      ...demoDay(previousEnd)
        ["daily-fees"].service.filter((item) => item.fields.serviceFee === 800)
        .map((item) => ({
          ...item,
          fields: { ...item.fields, statisticsDetailDate: previousEnd, statisticsDate: startDate }
        })),
      ...service
        .filter((item) => item.fields.serviceFee === 800)
        .map((item) => ({
          ...item,
          fields: { ...item.fields, statisticsDetailDate: detailDate, statisticsDate: settlementDate }
        }))
    ],
    api: api.map((row) => ({
      ...row,
      statisticsDate: endDate,
      statisticsDetailDate: month + String(Number(endDate.slice(-2)) - 1)
    }))
  }
}

export function demoAccountMonth(month: string): AccountMonthData {
  const today = shanghaiDate()
  const { balance, totalDepositedFen } = demoDay(today).prepayment
  const days = monthDays(month, today).slice(-5).reverse()
  return {
    balance,
    totalDepositedFen,
    dailyCosts: days.map((date) => {
      const day = demoDay(date).prepayment
      return {
        ...day.dailyCosts,
        date,
        orderCount: day.orderCount,
        bookingFen: 101800,
        refundFen: 29520,
        refundFeeFen: 3280,
        changeFeeFen: 500,
        accountCash: day.ledger[0]?.accountCash
      }
    }),
    ledger: days.flatMap((date) => demoDay(date).prepayment.ledger)
  }
}

export function demoSettlementMonth(month: string) {
  const yesterday = shanghaiDate(new Date(Date.now() - 86400000))
  return monthDays(month, yesterday)
    .slice(-3)
    .reverse()
    .map((date) => ({ date, snapshot: demoDay(date).settlement }))
}
