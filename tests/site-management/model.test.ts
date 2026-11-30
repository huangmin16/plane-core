import { describe, expect, it } from "vitest"
import {
  deleteStation,
  stationRows,
  validateCity,
  saveCity,
  validateStation,
  type City,
  type Station
} from "@/views/site-management/model"

const city: City = { id: "c1", code: "BJS", name: "北京", pinyin: "beijing", initials: "bj" }
const station: Station = {
  id: "s1",
  code: "CBQ",
  name: "潮汕站",
  enabled: true,
  locations: [
    { city: "潮州", district: "潮安区" },
    { city: "汕头", district: "" }
  ]
}

describe("站点数据业务规则", () => {
  it("三字码选填，允许多个城市留空，填写时校验格式和唯一性", () => {
    expect(validateCity({ ...city, code: " " }, [])).toBe("")
    const withoutAirport = { ...city, code: "" }
    expect(validateCity(withoutAirport, [{ ...withoutAirport, id: "c2" }])).toBe("")
    expect(validateCity({ ...withoutAirport, code: "BJ" }, [])).toContain("三位")
    expect(validateCity({ ...withoutAirport, code: " bjs " }, [city], city.id)).toBe("")
    expect(validateCity({ ...withoutAirport, id: "c2", code: " bjs " }, [city])).toContain("已存在")
  })
  it("城市代码唯一，允许编辑自身，名称不可为空", () => {
    expect(validateCity(city, [city], city.id)).toBe("")
    expect(validateCity({ ...city, id: "c2" }, [city])).toContain("已存在")
    expect(validateCity({ ...city, code: "BJ" }, [])).toContain("三位")
    expect(validateCity({ ...city, name: " " }, [])).toContain("名称")
  })
  it("城市ID必填且唯一，编辑ID替换原记录并保留其他城市", () => {
    expect(validateCity({ ...city, id: " " }, [])).toContain("城市ID")
    expect(validateCity(city, [city])).toContain("城市ID已存在")
    const other = { ...city, id: "c2", code: "SHA" }
    expect(validateCity({ ...city, id: other.id }, [city, other], city.id)).toContain("城市ID已存在")
    const updated = { ...city, id: "c3", code: "" }
    expect(saveCity([city, other], updated, city.id)).toEqual([updated, other])
    expect(() => saveCity([city, other], { ...city, code: "SHA" }, city.id)).toThrow("三字码已存在")
    expect(saveCity([city], { ...other, code: "" })).toEqual([city, { ...other, code: "" }])
  })
  it("站点代码在多个城市归属之间仍全局唯一", () => {
    expect(validateStation(station, [station])).toBe("")
    expect(validateStation({ ...station, id: "s2", code: "cbq" }, [station])).toContain("已存在")
    const rows = stationRows([station])
    expect(rows.map((row) => row.city)).toEqual(["潮州", "汕头"])
    expect(new Set(rows.map((row) => row.rowKey)).size).toBe(2)
  })
  it("必须绑定市，区县可选，同一市不可重复", () => {
    expect(validateStation({ ...station, locations: [] }, [])).toContain("所属城市")
    expect(validateStation({ ...station, locations: [{ city: "潮州", district: "" }] }, [])).toBe("")
    expect(
      validateStation(
        {
          ...station,
          locations: [
            { city: "潮州", district: "" },
            { city: " 潮州 ", district: "" }
          ]
        },
        []
      )
    ).toContain("不可重复")
  })
  it("启用站点禁止删除，停用后整体删除所有城市行", () => {
    expect(() => deleteStation({ cities: [city], stations: [station] }, station.id)).toThrow("已停用")
    const result = deleteStation({ cities: [city], stations: [{ ...station, enabled: false }] }, station.id)
    expect(stationRows(result.stations)).toEqual([])
    expect(result.cities).toEqual([city])
  })
})
