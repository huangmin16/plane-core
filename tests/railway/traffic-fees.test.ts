import { expect, it } from "vitest"
import { demoEditTrafficFee, demoTrafficFees } from "../../src/api/railway/demo"
import { applyTrafficFeeEdit, summarizeTrafficFees } from "../../src/api/railway/traffic-fees"

const query = { startDate: "20261101", endDate: "20261130" }
const day = { statisticsDetailDate: query.startDate, apiClass: "1" }
const lookup = { ...day, apiType: "2", apiUrl: "/lookup", requestSuccess: 8, requestTotal: 50 }
const connect = { ...day, apiType: "1", apiUrl: "/connect", requestSuccess: 2 }
const bill = { ...day, requestSuccess: 10, realServiceFee: "13.25" }
const usage = [
  { ...lookup, subcompanyNo: "A", subcompanyName: "甲公司", requestSuccess: 4 },
  { ...lookup, subcompanyNo: "B", subcompanyName: "乙公司", requestSuccess: 2 },
  { ...connect, subcompanyNo: "A", subcompanyName: "甲公司" }
]

it("按接口类型计算有效请求占比并保留未归属流量，分摊金额合计等于官方实付费", () => {
  const rows = summarizeTrafficFees(query, [lookup, connect], [bill], usage)
  expect(rows).toEqual([
    { apiType: "1", subcompanyNo: "A", subcompanyName: "甲公司", requestSuccess: 2, share: 1, feeFen: 3 },
    { apiType: "2", subcompanyNo: "A", subcompanyName: "甲公司", requestSuccess: 4, share: 0.5, feeFen: 5 },
    { apiType: "2", subcompanyNo: "B", subcompanyName: "乙公司", requestSuccess: 2, share: 0.25, feeFen: 2 },
    { apiType: "2", subcompanyNo: null, subcompanyName: "", requestSuccess: 2, share: 0.25, feeFen: 3 }
  ])
})

it("日账次数不一致时保留流量而不显示已核对费用", () => {
  const rows = summarizeTrafficFees(query, [lookup, connect], [{ ...bill, requestSuccess: 9 }], usage)
  expect(rows.every((row) => row.feeFen === null)).toBe(true)
  expect(rows.reduce((total, row) => total + row.requestSuccess, 0)).toBe(10)
})

it("拒绝本地子公司次数超出官方接口次数", () => {
  expect(() => summarizeTrafficFees(query, [lookup, connect], [bill], [{ ...usage[0], requestSuccess: 9 }])).toThrow(
    "有效请求次数超过 12306 明细"
  )
})

it("修改调用记录的结算方和次数，重新分摊且拒绝超额或旧版本", () => {
  const date = "20261120"
  const dayQuery = { startDate: date, endDate: date }
  const start = demoTrafficFees(dayQuery)
  const from = start.find((row) => row.subcompanyName === "湖北邮政" && row.apiType === "3")!
  const to = start.find((row) => row.subcompanyName === "湖南邮政" && row.apiType === "3")!
  const record = from.editableRecords![0]
  const edit = { ...record, settlementParty: "湖南邮政" }
  expect(() => demoEditTrafficFee({ ...edit, requestSuccess: record.maxRequestSuccess + 1 })).toThrow("超过 12306")
  expect(() => demoEditTrafficFee({ ...edit, settlementParty: "邮储银行" })).toThrow("有效的结算方")
  const updatedCount = record.requestSuccess - 2
  demoEditTrafficFee({ ...edit, requestSuccess: updatedCount })
  const updated = demoTrafficFees(dayQuery).filter((row) => row.apiType === "3")
  expect(updated.some((row) => row.subcompanyName === "湖北邮政")).toBe(false)
  const moved = updated.find((row) => row.subcompanyName === "湖南邮政")!
  expect(moved.requestSuccess).toBe(to.requestSuccess + updatedCount)
  expect(updated.find((row) => row.subcompanyNo === null)?.requestSuccess).toBe(3)
  expect(updated.reduce((total, row) => total + (row.feeFen ?? 0), 0)).toBe(
    start.filter((row) => row.apiType === "3").reduce((total, row) => total + (row.feeFen ?? 0), 0)
  )
  expect(() => demoEditTrafficFee(edit)).toThrow("已更新")

  const saved = moved.editableRecords!.find((item) => item.id === record.id)!
  demoEditTrafficFee({ ...saved, settlementParty: "北京邮政", requestSuccess: 0 })
  expect(demoTrafficFees(dayQuery).find((row) => row.subcompanyName === "北京邮政")).toMatchObject({
    requestSuccess: 0,
    editableRecords: [{ id: record.id, requestSuccess: 0 }]
  })
})

it("空白结算方可分配次数，重新查询后保留剩余次数及已分配记录", () => {
  const date = "20261121"
  const dayQuery = { startDate: date, endDate: date }
  const rows = demoTrafficFees(dayQuery)
  const blank = rows.find((row) => row.subcompanyNo === null && row.apiType === "3")!
  expect(blank.subcompanyName).toBe("")
  const record = blank.editableRecords![0]
  const edit = { ...record, settlementParty: "北京邮政" }
  expect(record.fromUnassigned).toBe(true)
  expect(() => demoEditTrafficFee({ ...edit, requestSuccess: record.maxRequestSuccess + 1 })).toThrow("超过 12306")
  demoEditTrafficFee(edit)
  const updated = demoTrafficFees(dayQuery).filter((row) => row.apiType === "3")
  expect(updated.some((row) => row.subcompanyNo === null)).toBe(false)
  expect(updated.find((row) => row.subcompanyName === "北京邮政")).toMatchObject({
    requestSuccess: record.requestSuccess,
    editableRecords: [{ requestSuccess: record.requestSuccess }]
  })
  expect(updated.reduce((total, row) => total + (row.feeFen ?? 0), 0)).toBe(
    rows.filter((row) => row.apiType === "3").reduce((total, row) => total + (row.feeFen ?? 0), 0)
  )
  expect(() => demoEditTrafficFee(edit)).toThrow("可分配次数已变化")
})

it("按调用维度定位旧归属记录，允许补分部分空白次数并阻止重复保存", () => {
  const details = [lookup, connect]
  const dailyFees = [bill]
  const source = { details, dailyFees }
  const rows = summarizeTrafficFees(query, details, dailyFees, usage, true)
  const party = { subcompanyNo: "POST", subcompanyName: "湖北邮政", owner: "group" as const }
  const legacy = rows.find((row) => row.subcompanyNo === "A" && row.apiType === "2")!.editableRecords![0]
  const moved = applyTrafficFeeEdit(usage, { ...legacy, settlementParty: party.subcompanyName }, party, source)
  const blank = rows.find((row) => row.subcompanyNo === null)!.editableRecords![0]
  const edit = { ...blank, settlementParty: party.subcompanyName, requestSuccess: 1 }
  const assigned = applyTrafficFeeEdit(moved, edit, party, source)
  expect(
    summarizeTrafficFees(query, details, dailyFees, assigned, true).find((row) => row.subcompanyNo === null)
  ).toMatchObject({
    subcompanyName: "",
    requestSuccess: 1,
    editableRecords: [{ fromUnassigned: true, maxRequestSuccess: 1 }]
  })
  expect(() => applyTrafficFeeEdit(assigned, edit, party, source)).toThrow("可分配次数已变化")
})
