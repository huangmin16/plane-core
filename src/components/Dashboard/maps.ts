import type { MapRegion, DashboardRegion } from "./types"

export interface Boundary {
  type: "FeatureCollection"
  features: {
    type: "Feature"
    properties: { adcode?: number; name?: string; level?: string }
    geometry: { type: string; coordinates: unknown[] }
  }[]
}

export interface MapManifest {
  maps: Record<string, MapRegion>
}

export const CHINA: MapRegion = { adcode: 100000, name: "全国", level: "china", parent: null }

async function readLocalJson(file: string, signal?: AbortSignal) {
  const url = new URL(`./assets/maps/${file}.json`, import.meta.url)
  const response = await fetch(url.href, { signal })
  if (!response.ok) throw new Error(`本地地图读取失败 (${response.status})`)
  return response.json()
}

export async function loadManifest(signal?: AbortSignal): Promise<MapManifest> {
  const manifest = await readLocalJson("manifest", signal)
  if (!manifest?.maps?.[100000]) throw new Error("本地地图目录无效")
  return manifest
}

export async function loadBoundary(adcode: number, signal?: AbortSignal): Promise<Boundary> {
  if (!Number.isInteger(adcode) || adcode < 100000 || adcode > 999999) throw new Error("行政区代码无效")
  const boundary = await readLocalJson(String(adcode), signal)
  if (boundary?.type !== "FeatureCollection" || !Array.isArray(boundary.features) || !boundary.features.length) {
    throw new Error("本地地图数据无效")
  }
  return boundary
}

export function findRegion(regions: DashboardRegion[], adcode: number | undefined, name: string) {
  return (
    regions.find((region) => region.adcode != null && region.adcode === adcode) ??
    regions.find((region) => region.adcode == null && region.name === name)
  )
}

export function regionsForMap(regions: DashboardRegion[], map: MapRegion, manifest: MapManifest): DashboardRegion[] {
  if (map.level === "china") return regions
  const path: MapRegion[] = []
  let current: MapRegion | undefined = map
  while (current && current.parent) {
    path.unshift(current)
    current = manifest.maps[current.parent]
  }
  return path.reduce((children, region) => findRegion(children, region.adcode, region.name)?.children ?? [], regions)
}

/** 只有本级轮廓的区域（如台湾、东莞）也需要显示本级业务数据。 */
export function rowsForBoundary(regions: DashboardRegion[], map: MapRegion, manifest: MapManifest): DashboardRegion[] {
  const children = regionsForMap(regions, map, manifest)
  if (!map.parent) return children
  const parentRows = regionsForMap(regions, manifest.maps[map.parent], manifest)
  const self = findRegion(parentRows, map.adcode, map.name)
  return self ? [...children, self] : children
}
