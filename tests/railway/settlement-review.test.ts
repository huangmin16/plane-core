import { describe, expect, it, vi } from "vitest"
import { createRailwayService } from "../../src/api/railway/service"
import { type CheckSnapshot, type TicketLine } from "../../src/api/railway/reconciliation"
import { checkMonthSubmission, editSettlementAmount, settlementMonthPage } from "../../src/api/railway/settlement-month"
import { markSettlementOrder, settlementReview } from "../../src/api/railway/settlement-review"

const date = "20260102"
const sale = (sequenceNo: string, ticketNo: string, ticketPrice: number): TicketLine => ({
  sequenceNo,
  ticketNo,
  kind: "sale",
  fields: { ticketPrice }
})
const refund: TicketLine = {
  sequenceNo: "O1",
  ticketNo: "T2",
  kind: "refund",
  fields: { ticketPrice: 200, returnTotal: 150, returnCost: 50 }
}
const snapshot: CheckSnapshot = {
  revision: "r1",
  complete: true,
  settlementOwners: { O1: "group", O2: "group" },
  official: [sale("O1", "T1", 1000), refund, sale("O2", "T3", 400)],
  local: [sale("O1", "T1", 990), refund]
}

describe("日对账订单异常", () => {
  it("汇总同一订单下的票款，并区分待标记与已标记", () => {
    const review = settlementReview(snapshot)
    expect(review).toMatchObject({ officialTotal: 1250, localTotal: 840, markedCount: 0 })
    expect(review.rows[0]).toMatchObject({ sequenceNo: "O1", officialFen: 850, localFen: 840, issueCount: 1 })
    expect(review.rows[1]).toMatchObject({ sequenceNo: "O2", officialFen: 400, issueCount: 1 })
    expect(markSettlementOrder(snapshot, "r1", "O1")).toEqual(["O1"])
    expect(() => markSettlementOrder(snapshot, "old", "O1")).toThrow("日账已更新")
    expect(() => markSettlementOrder(snapshot, "r1", "unknown")).toThrow("没有自动识别的差异")
  })

  it("即使票款净额相同，仍识别相互抵消的票级金额差异", () => {
    const review = settlementReview({
      revision: "r1",
      complete: true,
      official: [sale("O1", "T1", 100), sale("O1", "T2", 200)],
      local: [sale("O1", "T1", 110), sale("O1", "T2", 190)]
    })
    expect(review.officialTotal).toBe(review.localTotal)
    expect(review.exceptions[0].issueCount).toBe(2)
  })

  it("后端按版本保存标记，只允许超管提交全部已标记的异常", async () => {
    type Platform = Parameters<typeof createRailwayService>[0]
    let current: CheckSnapshot = { ...snapshot }
    const supplierFeedback = vi.fn().mockResolvedValue({ result: "1", message: "12306 已接受核对结果" })
    const platform: Platform = {
      defaultCompanyNo: "C",
      localDay: vi
        .fn()
        .mockResolvedValue({ complete: true, revision: "source", rows: snapshot.local, settlementDates: [date] }),
      paymentReminder: vi.fn(),
      supplier: {
        ticketTotals: vi.fn(),
        serviceFeeSummary: vi.fn(),
        apiFees: vi.fn(),
        trafficFeeSource: vi.fn(),
        prepayment: vi.fn(),
        accountMonth: vi.fn(),
        dailyFees: vi.fn(),
        feeMonth: vi.fn(),
        orders: vi.fn(),
        serviceFees: vi.fn(),
        settlement: vi.fn().mockResolvedValue(snapshot.official),
        settlementMonth: vi.fn(),
        orderManagementDay: vi.fn(),
        feedback: supplierFeedback
      },
      snapshots: {
        publish: async () => current,
        markSettlementOrder: async (_filter, _revision, update) => {
          const markedOrderIds = update(current)
          current = { ...current, markedOrderIds }
          return markedOrderIds
        },
        feedback: async (_page, _filter, _revision, send) => send(current)
      },
      invoices: {
        day: vi.fn(),
        sync: vi.fn(),
        update: vi.fn(),
        issue: vi.fn(),
        notifyBank: vi.fn(),
        notifyRailway: vi.fn(),
        edit: vi.fn()
      }
    }
    const service = createRailwayService(platform)
    const admin = { isSuperAdmin: true }
    const submit = { type: "feedback", page: "settlement", revision: "r1", result: "1" } as const
    await expect(service.day("settlement", date)).resolves.toMatchObject({ canSubmitExceptions: false })
    await expect(service.command(date, submit, admin)).rejects.toThrow("先标记")
    await service.command(date, { type: "mark-settlement-order", revision: "r1", sequenceNo: "O1" })
    await expect(service.command(date, submit, admin)).rejects.toThrow("先标记")
    await service.command(date, { type: "mark-settlement-order", revision: "r1", sequenceNo: "O2" })
    await expect(service.day("settlement", date, admin)).resolves.toMatchObject({
      canSubmitExceptions: true,
      markedOrderIds: ["O1", "O2"]
    })
    await expect(service.command(date, submit)).rejects.toThrow("仅超级管理员")
    await expect(
      service.command(date, {
        type: "mark-settlement-order",
        revision: "r1",
        sequenceNo: "O2",
        marked: false
      })
    ).resolves.toMatchObject({ markedOrderIds: ["O1"] })
    await expect(service.command(date, submit, admin)).rejects.toThrow("先标记")
    await service.command(date, { type: "mark-settlement-order", revision: "r1", sequenceNo: "O2" })
    expect(supplierFeedback).not.toHaveBeenCalled()
    await expect(service.command(date, submit, admin)).resolves.toMatchObject({ message: "12306 已接受核对结果" })
    expect(supplierFeedback).toHaveBeenCalledOnce()
  })
})

describe("账期票款对账", () => {
  const query = { month: "202601", kind: "sale", page: 1 } as const

  it("按交易类别只返回请求页，异常进度和账期金额覆盖所有类别及页码", () => {
    const other = Array.from({ length: 20 }, (_, index) => sale("P" + index, "TP" + index, 100))
    const days = [
      {
        date,
        snapshot: { ...snapshot, official: [...snapshot.official, ...other], local: [...snapshot.local, ...other] }
      }
    ]
    const first = settlementMonthPage(days, query, true)
    const second = settlementMonthPage(days, { ...query, page: 2 }, true)
    expect(first).toMatchObject({
      total: 22,
      pageSize: 10,
      exceptions: 2,
      marked: 0,
      totals: { official: 3250, local: 2840 }
    })
    expect(first.rows).toHaveLength(10)
    expect(second.rows).toHaveLength(10)
    expect(settlementMonthPage(days, { ...query, page: 3 }, true).rows).toHaveLength(2)
    const refunds = settlementMonthPage(days, { ...query, kind: "refund" }, true)
    expect(refunds.total).toBe(1)
    expect(refunds.rows[0]).toMatchObject({ official: { ticketPrice: 200, returnTotal: 150, returnCost: 50 } })
    expect(refunds.exceptions).toBe(2)
  })

  it("改签金额按接口字段分别比较，差价和改签费可以单独触发异常", () => {
    const fields = {
      ticketPrice: 400,
      resignTicketNo: "N",
      resignTicketPrice: 500,
      resignTotal: 0,
      resignCost: 20,
      actualPayment: 120,
      ticketPriceDiff: 100,
      resignFee: 20
    }
    const ticket: TicketLine = { sequenceNo: "R", ticketNo: "T", kind: "resign", fields }
    const days = [
      {
        date,
        snapshot: { ...snapshot, official: [ticket], local: [{ ...ticket, fields: { ...fields, resignFee: 21 } }] }
      }
    ]
    const result = settlementMonthPage(days, { ...query, kind: "resign" }, false)
    expect(result.rows[0]).toMatchObject({
      official: { ticketPriceDiff: 100, resignFee: 20 },
      local: { resignFee: 21 },
      reasons: ["金额异常"]
    })
  })

  it("全部订单日均已标记才可提交，已成功日退出待提交队列", () => {
    const finished: CheckSnapshot = {
      ...snapshot,
      markedOrderIds: ["O1", "O2"],
      feedback: { result: "1", message: "已受理" }
    }
    const next = { date: "20260103", snapshot: { ...snapshot, revision: "r2", markedOrderIds: ["O1"] } }
    const days = [{ date, snapshot: finished }, next]
    const result = settlementMonthPage(days, query, true)
    expect(result).toMatchObject({ exceptions: 4, marked: 3, submittedDays: 1, pendingDays: 1 })
    expect(() => checkMonthSubmission(days, result.revision, true)).toThrow("先标记")
    next.snapshot.markedOrderIds.push("O2")
    expect(() => checkMonthSubmission(days, result.revision, false)).toThrow("仅超级管理员")
    expect(checkMonthSubmission(days, result.revision, true).map((day) => day.date)).toEqual(["20260103"])
  })

  it("银行只读，账期标记及提交范围仅包含集团", () => {
    const mixed: CheckSnapshot = {
      ...snapshot,
      settlementOwners: { O1: "group", O2: "bank" },
      local: [...snapshot.local, sale("O2", "T3", 390)],
      markedOrderIds: ["O1"]
    }
    const days = [{ date, snapshot: mixed }]
    const bank = settlementMonthPage(days, { ...query, owner: "bank" }, true)
    expect(bank).toMatchObject({
      exceptions: 1,
      marked: 1,
      total: 1,
      rows: [{ sequenceNo: "O2", owner: "bank", abnormal: true, markable: false, localTickets: [] }]
    })
    expect(() => markSettlementOrder(mixed, mixed.revision, "O2")).toThrow("仅集团")
    expect(() =>
      editSettlementAmount(mixed, {
        revision: mixed.revision,
        sequenceNo: "O2",
        ticketNo: "T3",
        kind: "sale",
        field: "ticketPrice",
        amountFen: 400
      })
    ).toThrow("仅集团")
    const [pending] = checkMonthSubmission(days, bank.revision, true)
    expect(pending.snapshot.official.every((ticket) => ticket.sequenceNo === "O1")).toBe(true)
    const unknown = { ...mixed, settlementOwners: undefined }
    expect(settlementMonthPage([{ date, snapshot: unknown }], query, true).complete).toBe(false)
  })
})

it("同页展示订退，修改本地金额后重新比较并清除该订单的标记", () => {
  const current = { ...snapshot, markedOrderIds: ["O1", "O2"] }
  const updated = editSettlementAmount(current, {
    revision: "r1",
    sequenceNo: "O1",
    ticketNo: "T1",
    kind: "sale",
    field: "ticketPrice",
    amountFen: 1000
  })
  const result = settlementMonthPage([{ date, snapshot: updated }], { month: "202601", kind: "all", page: 1 }, true)
  expect(result.rows.map((row) => row.kind)).toEqual(["sale", "refund", "sale"])
  expect(result.rows[0].abnormal).toBe(false)
  expect(updated.markedOrderIds).toEqual(["O2"])
  expect(current.local[0].fields.ticketPrice).toBe(990)
})
