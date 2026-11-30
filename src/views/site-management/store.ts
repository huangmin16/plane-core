import { ref } from "vue"
import { storageKey, type SiteData } from "./model"
import { createMockSiteData } from "./mock"

const data = ref<SiteData>({ cities: [], stations: [] })
let loaded = false

// Only publish a mutation after persistence succeeds, so quota/access errors cannot report a false success.
export function useSiteData() {
  if (!loaded) {
    const saved = localStorage.getItem(storageKey)
    if (saved) {
      const parsed: SiteData = JSON.parse(saved)
      if (!Array.isArray(parsed.cities) || !Array.isArray(parsed.stations)) throw new Error("站点数据格式错误")
      data.value = {
        ...parsed,
        cities: parsed.cities.map(({ id, code, name, pinyin, initials }) => ({ id, code, name, pinyin, initials }))
      }
    } else {
      const initial = createMockSiteData()
      localStorage.setItem(storageKey, JSON.stringify(initial))
      data.value = initial
    }
    loaded = true
  }
  function save(next: SiteData) {
    localStorage.setItem(storageKey, JSON.stringify(next))
    data.value = next
  }
  return { data, save }
}
