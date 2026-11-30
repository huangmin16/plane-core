export interface City {
  id: string
  code: string
  name: string
  pinyin: string
  initials: string
}

export interface Station {
  id: string
  code: string
  name: string
  enabled: boolean
  locations: { city: string; district: string }[]
}

export interface SiteData {
  cities: City[]
  stations: Station[]
}

export const storageKey = "plane-site-management-v1"

export function validateCity(city: City, cities: City[], originalId?: string) {
  if (!city.id.trim()) return "请输入城市ID"
  if (cities.some((item) => item.id !== originalId && item.id === city.id.trim())) return "城市ID已存在"
  const code = city.code.trim().toUpperCase()
  if (code && !/^[A-Z]{3}$/.test(code)) return "城市三字码须为三位英文字母"
  if (!city.name.trim()) return "请输入城市名称"
  if (code && cities.some((item) => item.id !== originalId && item.code.trim().toUpperCase() === code)) {
    return "城市三字码已存在"
  }
  return ""
}

export function saveCity(cities: City[], city: City, originalId?: string): City[] {
  const error = validateCity(city, cities, originalId)
  if (error) throw new Error(error)
  if (originalId === undefined) return [...cities, city]
  return cities.map((item) => (item.id === originalId ? city : item))
}

export function validateStation(station: Station, stations: Station[]) {
  if (!station.name.trim()) return "请输入火车站名称"
  if (!station.code.trim()) return "请输入站点代码"
  if (stations.some((item) => item.id !== station.id && item.code.toUpperCase() === station.code.toUpperCase())) {
    return "站点代码已存在"
  }
  if (!station.locations.length || station.locations.some((item) => !item.city.trim())) return "请填写所属城市"
  const cities = station.locations.map((item) => item.city.trim())
  if (new Set(cities).size !== cities.length) return "所属城市不可重复"
  return ""
}

export function stationRows(stations: Station[]) {
  return stations.flatMap((station) =>
    station.locations.map((location, index) => ({ ...station, ...location, rowKey: `${station.id}-${index}` }))
  )
}

export function deleteStation(data: SiteData, id: string): SiteData {
  const station = data.stations.find((item) => item.id === id)
  if (!station || station.enabled) throw new Error("仅可删除已停用的站点")
  return { ...data, stations: data.stations.filter((item) => item.id !== id) }
}
