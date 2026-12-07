import { afterEach, describe, expect, it, vi } from "vitest"
import { createRailwayService } from "../../src/api/railway/service"

const { request } = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock("@/utils/service", () => ({ request }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe("默认企业", () => {
  it("订单管理演示仅上个月包含未归属订单，并可修改归属", async () => {
    vi.resetModules()
    vi.stubEnv("VITE_RAILWAY_API_BASE", "")
    const { queryOrderManagement, updateOrderOwner } = await import("../../src/api/railway/gateway")
    const { previousOrderMonth } = await import("../../src/api/railway/order-management")
    const month = previousOrderMonth()
    const olderMonth = previousOrderMonth(month + "15")
    const rows = await queryOrderManagement(month)
    const unassigned = rows.filter(({ owner }) => owner === "other")
    expect(new Set(unassigned.map(({ kind }) => kind))).toEqual(new Set(["sale", "refund", "resign"]))
    expect((await queryOrderManagement(olderMonth)).some(({ owner }) => owner === "other")).toBe(false)
    const { orderDate, sequenceNo } = unassigned[0]
    await updateOrderOwner({ month, orderDate, sequenceNo, owner: "bank" })
    expect((await queryOrderManagement(month)).find((row) => row.sequenceNo === sequenceNo)?.owner).toBe("bank")
    await expect(updateOrderOwner({ month: olderMonth, orderDate, sequenceNo, owner: "group" })).rejects.toThrow(
      "仅上个月账期可修改归属方"
    )
  })

  it("查询及操作请求仅发送业务日期和操作字段", async () => {
    vi.resetModules()
    vi.stubEnv("VITE_RAILWAY_API_BASE", "/internal-api")
    const { queryAccountMonth, queryFeeMonth, railwayGateway } = await import("../../src/api/railway/gateway")
    request.mockResolvedValue({ data: { message: "已受理" } })
    const date = "20260102"
    await railwayGateway.day("orders", date)
    await railwayGateway.command(date, { type: "invoice-sync" })
    await queryFeeMonth("202602")
    await queryAccountMonth("202602")
    expect(request).toHaveBeenNthCalledWith(1, expect.objectContaining({ params: { date } }))
    expect(request).toHaveBeenNthCalledWith(2, expect.objectContaining({ data: { type: "invoice-sync", date } }))
    expect(request).toHaveBeenNthCalledWith(3, expect.objectContaining({ params: { month: "202602" } }))
    expect(request).toHaveBeenNthCalledWith(
      4,
      expect.objectContaining({ url: "/railway-reconciliation/prepayment", params: { month: "202602" } })
    )
  })

  it("未配置后端时提供预付款及报账演示，不发送请求", async () => {
    vi.resetModules()
    vi.stubEnv("VITE_RAILWAY_API_BASE", "")
    const { queryAccountMonth, railwayDemo, railwayGateway } = await import("../../src/api/railway/gateway")
    const date = "20260102"
    expect(railwayDemo).toBe(true)
    const account = await queryAccountMonth("202601")
    expect(account.dailyCosts[0]).toMatchObject({ date: "20260131", orderCount: 3 })
    expect(account.ledger.every((row) => String(row.tradeDate).startsWith("202601"))).toBe(true)
    const day = await railwayGateway.day("prepayment", date)
    expect(day.balance.realTimeCash).toBeGreaterThan(0)
    expect(day.totalDepositedFen).toBeGreaterThan(day.balance.realTimeCash as number)
    expect(day.orderCount).toBe(3)
    expect(day.ledger).toHaveLength(2)
    expect(day.ledger[0]).toMatchObject({ tradeDate: date, tradeTotal: 27780, accountCash: "24563000" })
    await expect(
      railwayGateway.command(date, { type: "payment-reminder", amountFen: 3000, note: "补足余额" })
    ).resolves.toEqual({ message: "演示报账付款提醒已生成" })
    expect(request).not.toHaveBeenCalled()
  })

  it("服务端使用已配置的企业号执行查询及操作", async () => {
    const prepayment = vi.fn().mockResolvedValue({ balance: {}, ledger: [] })
    const paymentReminder = vi.fn().mockResolvedValue("已受理")
    const localDay = vi.fn().mockResolvedValue({ complete: true, sequenceNos: ["O1", "O1", "O2"] })
    const service = createRailwayService({
      defaultCompanyNo: " C ",
      totalDepositedFen: vi.fn().mockResolvedValue(32000000),
      supplier: {
        ticketTotals: vi.fn(),
        serviceFeeSummary: vi.fn(),
        apiFees: vi.fn(),
        trafficFeeSource: vi.fn(),
        prepayment,
        accountMonth: vi.fn(),
        settlement: vi.fn(),
        settlementMonth: vi.fn(),
        orderManagementDay: vi.fn(),
        dailyFees: vi.fn(),
        feeMonth: vi.fn(),
        orders: vi.fn(),
        serviceFees: vi.fn(),
        feedback: vi.fn()
      },
      localDay,
      snapshots: { publish: vi.fn(), feedback: vi.fn(), markSettlementOrder: vi.fn() },
      paymentReminder,
      invoices: {
        day: vi.fn(),
        sync: vi.fn(),
        update: vi.fn(),
        issue: vi.fn(),
        notifyBank: vi.fn(),
        notifyRailway: vi.fn(),
        edit: vi.fn()
      }
    })

    const date = "20260102"
    await expect(service.day("prepayment", date)).resolves.toMatchObject({ totalDepositedFen: 32000000, orderCount: 2 })
    expect(localDay).toHaveBeenCalledWith("orders", { companyNo: "C", date })
    localDay.mockResolvedValueOnce({ complete: true, sequenceNos: [] })
    await expect(service.day("prepayment", date)).resolves.toMatchObject({ orderCount: 0 })
    localDay.mockResolvedValueOnce({ complete: false, sequenceNos: ["O1"] })
    await expect(service.day("prepayment", date)).resolves.toMatchObject({ orderCount: undefined })
    localDay.mockRejectedValueOnce(new Error("订单索引不可用"))
    await expect(service.day("prepayment", date)).resolves.toMatchObject({ orderCount: undefined })
    await service.command(date, { type: "payment-reminder", amountFen: 3000, note: "补足余额" })
    expect(prepayment).toHaveBeenCalledWith({ companyNo: "C", date })
    expect(paymentReminder).toHaveBeenCalledWith({ companyNo: "C", date }, 3000, "补足余额")
  })
})
