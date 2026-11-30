import { readFileSync, statSync } from "node:fs"
import { resolve } from "node:path"
import { flushPromises, mount } from "@vue/test-utils"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import Dashboard from "@/components/Dashboard/index.vue"
import { demoData } from "@/components/Dashboard/data"
import { loadBoundary, type MapManifest } from "@/components/Dashboard/maps"

const charts = vi.hoisted(() => ({ instances: [] as any[] }))
vi.mock("echarts", () => ({
  init: vi.fn(() => {
    const chart = { setOption: vi.fn(), resize: vi.fn(), dispose: vi.fn(), on: vi.fn() }
    charts.instances.push(chart)
    return chart
  }),
  registerMap: vi.fn()
}))

const mapDirectory = "src/components/Dashboard/assets/maps"
const readMap = (file: string) => JSON.parse(readFileSync(resolve(mapDirectory, file), "utf8"))
const catalog: MapManifest = readMap("manifest.json")
const wrappers: ReturnType<typeof mount>[] = []
const fetchLocal = async (url: string) => ({ ok: true, json: async () => readMap(url.split("/").pop()!) })
const mountDashboard = (adcode = 100000) => {
  const wrapper = mount(Dashboard, {
    props: { data: structuredClone(demoData), adcode },
    global: {
      stubs: { "el-button": { template: "<button><slot /></button>" }, "el-icon": { template: "<i><slot /></i>" } }
    }
  })
  wrappers.push(wrapper)
  return wrapper
}
const clickRegion = (name: string) => charts.instances[2].on.mock.calls[0][1]({ name, componentType: "series" })

beforeEach(() => {
  charts.instances.length = 0
  vi.stubGlobal("fetch", vi.fn(fetchLocal))
})
afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.unstubAllGlobals()
})

describe("Dashboard local maps", () => {
  it("shows Xiongan in Hebei and drills down to its three source counties", async () => {
    const wrapper = mountDashboard(130000)
    await wrapper.setProps({
      data: {
        ...demoData,
        regions: [
          {
            adcode: 130000,
            name: "河北省",
            orders: 12,
            amount: 600,
            children: [
              {
                adcode: 133100,
                name: "雄安新区",
                orders: 12,
                amount: 600,
                children: [{ adcode: 130629, name: "容城县", orders: 4, amount: 200 }]
              }
            ]
          }
        ]
      }
    })
    await flushPromises()
    expect(
      charts.instances[2].setOption.mock.lastCall[0].series[0].data.find((row: any) => row.name === "雄安新区")?.value
    ).toBe(600)
    clickRegion("雄安新区")
    await flushPromises()
    expect(wrapper.emitted("region-change")?.at(-1)?.[0]).toMatchObject({
      adcode: 133100,
      parent: 130000,
      level: "city"
    })
    const rows = charts.instances[2].setOption.mock.lastCall[0].series[0].data
    expect(rows.map((row: any) => row.name).sort()).toEqual(["安新县", "容城县", "雄县"])
    expect(rows.find((row: any) => row.name === "容城县").value).toBe(200)
    const baoding = readMap("130600.json")
    expect(baoding.features.some((feature: any) => [130629, 130632, 130638].includes(feature.properties.adcode))).toBe(
      false
    )
  })

  it("ships every province and city referenced by the boundary hierarchy", () => {
    expect(Object.values(catalog.maps).filter((map) => map.level === "province")).toHaveLength(34)
    for (const map of Object.values(catalog.maps)) {
      const boundary = readMap(`${map.adcode}.json`)
      expect(boundary.type).toBe("FeatureCollection")
      expect(boundary.features.length).toBeGreaterThan(0)
      expect(statSync(resolve(mapDirectory, `${map.adcode}.json`)).size).toBeGreaterThan(0)
      if (map.level !== "city") {
        for (const feature of boundary.features) {
          const { adcode, level } = feature.properties
          if (adcode === map.adcode || !["province", "city"].includes(level)) continue
          expect(catalog.maps[adcode]?.parent).toBe(map.adcode)
        }
      }
    }
  })

  it("drills down without business rows, returns one level, and never requests an external host", async () => {
    const wrapper = mountDashboard()
    await wrapper.setProps({ data: { ...demoData, regions: [] } })
    await flushPromises()
    clickRegion("广东省")
    await flushPromises()
    clickRegion("广州市")
    await flushPromises()
    expect(wrapper.emitted("update:adcode")?.map((args) => args[0])).toEqual([100000, 440000, 440100])
    clickRegion("天河区")
    await flushPromises()
    expect(wrapper.emitted("region-click")?.at(-1)?.[0]).toMatchObject({ adcode: 440106, name: "天河区" })
    expect(wrapper.emitted("update:adcode")).toHaveLength(3)
    await wrapper
      .findAll("button")
      .find((button) => button.text().includes("返回上级"))!
      .trigger("click")
    await flushPromises()
    expect(wrapper.emitted("update:adcode")?.at(-1)).toEqual([440000])
    expect(vi.mocked(fetch).mock.calls.every(([url]) => String(url).includes("/Dashboard/assets/maps/"))).toBe(true)
  })

  it("updates pie charts and city amounts when external data changes", async () => {
    const wrapper = mountDashboard(440000)
    await flushPromises()
    const data = structuredClone(demoData)
    data.summary.unpaidOrderPercentage = 12
    data.regions.find((region) => region.adcode === 440000)!.children![0].amount = 9988
    await wrapper.setProps({ data })
    expect(charts.instances).toHaveLength(3)
    expect(charts.instances[0].setOption.mock.lastCall[0].series[0].label.formatter).toBe("12%")
    expect(
      charts.instances[2].setOption.mock.lastCall[0].series[0].data.find((row: any) => row.name === "广州市").value
    ).toBe(9988)
    await wrapper.setProps({ adcode: 440100 })
    await flushPromises()
    expect(wrapper.emitted("region-change")?.at(-1)?.[0]).toMatchObject({ level: "city", adcode: 440100 })
  })

  it("keeps the current map on failure and allows retry", async () => {
    const wrapper = mountDashboard()
    await flushPromises()
    vi.mocked(fetch).mockRejectedValueOnce(new Error("地图文件读取失败"))
    clickRegion("广东省")
    await flushPromises()
    expect(wrapper.find('[role="alert"]').text()).toContain("地图文件读取失败")
    expect(wrapper.emitted("update:adcode")).toHaveLength(1)
    await wrapper
      .findAll("button")
      .find((button) => button.text() === "重试")!
      .trigger("click")
    await flushPromises()
    expect(wrapper.emitted("update:adcode")?.at(-1)).toEqual([440000])
  })

  it("shows municipality districts and preserves values on an outline-only map", async () => {
    const wrapper = mountDashboard(110000)
    await flushPromises()
    expect(
      charts.instances[2].setOption.mock.lastCall[0].series[0].data.find((row: any) => row.name === "东城区").value
    ).toBe(2100000)
    clickRegion("东城区")
    await flushPromises()
    expect(wrapper.emitted("update:adcode")).toHaveLength(1)
    await wrapper.setProps({
      adcode: 441900,
      data: {
        ...demoData,
        regions: [
          {
            adcode: 440000,
            name: "广东省",
            orders: 10,
            amount: 100,
            children: [{ adcode: 441900, name: "东莞市", orders: 10, amount: 100 }]
          }
        ]
      }
    })
    await flushPromises()
    expect(
      charts.instances[2].setOption.mock.lastCall[0].series[0].data.find((row: any) => row.name === "东莞市").value
    ).toBe(100)
  })

  it("ignores a stale load when an external selection returns to the current map", async () => {
    const wrapper = mountDashboard()
    await flushPromises()
    let finish!: (response: any) => void
    vi.mocked(fetch).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        })
    )
    await wrapper.setProps({ adcode: 440000 })
    await wrapper.setProps({ adcode: 100000 })
    await flushPromises()
    finish(await fetchLocal("/maps/440000.json"))
    await flushPromises()
    expect(wrapper.emitted("update:adcode")?.at(-1)).toEqual([100000])
    expect(wrapper.emitted("region-change")?.some((args: any) => args[0].adcode === 440000)).toBe(false)
  })

  it("aborts pending requests and disposes charts on unmount", async () => {
    const wrapper = mountDashboard()
    const signal = vi.mocked(fetch).mock.calls[0][1]?.signal
    wrapper.unmount()
    await flushPromises()
    expect(signal?.aborted).toBe(true)
    charts.instances.forEach((chart) => expect(chart.dispose).toHaveBeenCalledOnce())
    expect(wrapper.emitted("region-change")).toBeUndefined()
    wrappers.splice(wrappers.indexOf(wrapper), 1)
  })

  it("rejects missing or malformed local map files", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ ok: false, status: 404 } as Response)
    await expect(loadBoundary(440000)).rejects.toThrow("404")
    vi.mocked(fetch).mockResolvedValueOnce({ ok: true, json: async () => ({ features: [] }) } as Response)
    await expect(loadBoundary(440000)).rejects.toThrow("无效")
  })
})
