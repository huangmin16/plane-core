<script setup lang="ts">
import { computed, ref, shallowRef, onMounted, onBeforeUnmount, watch } from "vue"
import * as echarts from "echarts"
import { ElButton, ElIcon } from "element-plus"
import "element-plus/dist/index.css"
import { Back, Tickets, Money, Document, Position, OfficeBuilding, Van } from "@element-plus/icons-vue"
import type { DashboardData, MapRegion, RegionSelection } from "./types"
import { CHINA, loadManifest, loadBoundary, findRegion, rowsForBoundary, type Boundary, type MapManifest } from "./maps"

const props = withDefaults(
  defineProps<{
    data: DashboardData
    /** 可通过 v-model:adcode 从外部切换全国、省、市地图。 */
    adcode?: number
  }>(),
  { adcode: 100000 }
)
const emit = defineEmits<{
  "update:adcode": [adcode: number]
  "region-change": [region: MapRegion]
  "region-click": [selection: RegionSelection]
  "map-error": [error: Error]
}>()
const summaryData = computed(() => props.data.summary)
const currentMap = shallowRef<MapRegion>(CHINA)
const mapLoading = ref(false)
const mapError = ref("")
const requestedAdcode = ref(props.adcode)
const chartRef1 = ref<HTMLElement | null>(null)
const chartRef2 = ref<HTMLElement | null>(null)
const mapRef = ref<HTMLElement | null>(null)
let chart1: echarts.ECharts | null = null
let chart2: echarts.ECharts | null = null
let mapChart: echarts.ECharts | null = null
let manifest: MapManifest | undefined
let boundary: Boundary | undefined
let controller: AbortController | undefined
let resizeObserver: ResizeObserver | undefined
let disposed = false

const formatNumber = (num: number): string => num.toLocaleString("zh-CN")

function renderMap() {
  if (!mapChart || !boundary || !manifest) return
  const rows = rowsForBoundary(props.data.regions, currentMap.value, manifest)
  const features = boundary.features.filter((feature) => feature.properties.name)
  const maxAmount = Math.max(
    1,
    ...features.map(({ properties }) => findRegion(rows, properties.adcode, properties.name!)?.amount ?? 0)
  )
  mapChart.setOption(
    {
      tooltip: {
        trigger: "item",
        renderMode: "richText",
        formatter: (params: unknown) => {
          const name = (params as { name: string }).name
          const feature = features.find((feature) => feature.properties.name === name)
          const row = findRegion(rows, feature?.properties.adcode, name)
          const description = row
            ? `${name}\n累计订单数：${formatNumber(row.orders)}\n累计订单金额：¥${formatNumber(row.amount)}`
            : `${name}\n暂无数据`
          const note = manifest?.maps[feature?.properties.adcode ?? 0]?.boundaryNote
          return note ? `${description}\n${note}` : description
        }
      },
      series: [
        {
          type: "map",
          map: `dashboard_${currentMap.value.adcode}`,
          roam: true,
          label: { show: true, fontSize: 10, color: "#333" },
          emphasis: { itemStyle: { areaColor: "rgba(0,174,120,0.9)" } },
          data: features.map(({ properties }) => {
            const row = findRegion(rows, properties.adcode, properties.name!)
            const amount = row?.amount ?? 0
            return {
              name: properties.name,
              value: amount,
              itemStyle: {
                areaColor: `rgba(0,174,120,${0.15 + (Math.max(0, amount) / maxAmount) * 0.65})`,
                borderColor: "#fff",
                borderWidth: 1
              }
            }
          })
        }
      ]
    },
    { notMerge: true }
  )
}

async function navigate(adcode: number) {
  requestedAdcode.value = adcode
  controller?.abort()
  const request = new AbortController()
  controller = request
  mapLoading.value = true
  mapError.value = ""
  try {
    const catalog = manifest ?? (await loadManifest(request.signal))
    const target = catalog.maps[adcode]
    if (!target) throw new Error(`未收录行政区 ${adcode} 的地图`)
    const geo = await loadBoundary(adcode, request.signal)
    if (disposed || request.signal.aborted) return
    manifest = catalog
    // ECharts accepts GeoJSON; its internal geometry union is narrower than our validated boundary interface.
    echarts.registerMap(`dashboard_${adcode}`, geo as Parameters<typeof echarts.registerMap>[1])
    boundary = geo
    currentMap.value = target
    renderMap()
    emit("update:adcode", adcode)
    emit("region-change", { ...target })
  } catch (cause) {
    if (disposed || request.signal.aborted) return
    const error = cause instanceof Error ? cause : new Error(String(cause))
    mapError.value = error.message
    emit("map-error", error)
  } finally {
    if (!disposed && controller === request) mapLoading.value = false
  }
}

function goBack() {
  if (currentMap.value.parent) void navigate(currentMap.value.parent)
}

function resizeCharts() {
  chart1?.resize()
  chart2?.resize()
  mapChart?.resize()
}

watch(
  () => props.adcode,
  (adcode) => {
    if (mapChart && (adcode !== currentMap.value.adcode || mapLoading.value)) void navigate(adcode)
  }
)
watch(
  () => props.data,
  () => {
    initOrderChart()
    initAmountChart()
    renderMap()
  },
  { deep: true }
)

onMounted(() => {
  initOrderChart()
  initAmountChart()
  if (mapRef.value) {
    mapChart = echarts.init(mapRef.value)
    mapChart.on("click", (params) => {
      if (mapLoading.value || !manifest || !boundary || params.componentType !== "series") return
      const feature = boundary.features.find((feature) => feature.properties.name === params.name)
      const code = feature?.properties.adcode
      if (!code || !feature?.properties.name) return
      const rows = rowsForBoundary(props.data.regions, currentMap.value, manifest)
      emit("region-click", {
        adcode: code,
        name: feature.properties.name,
        data: findRegion(rows, code, feature.properties.name)
      })
      const target = manifest.maps[code]
      if (currentMap.value.level !== "city" && target?.parent === currentMap.value.adcode) void navigate(code)
    })
    void navigate(props.adcode)
  }
  if (typeof ResizeObserver !== "undefined") {
    resizeObserver = new ResizeObserver(resizeCharts)
    for (const element of [chartRef1.value, chartRef2.value, mapRef.value]) {
      if (element) resizeObserver.observe(element)
    }
  }
  window.addEventListener("resize", resizeCharts)
})

onBeforeUnmount(() => {
  disposed = true
  controller?.abort()
  resizeObserver?.disconnect()
  window.removeEventListener("resize", resizeCharts)
  chart1?.dispose()
  chart2?.dispose()
  mapChart?.dispose()
})

// 未出账占比图

const initOrderChart = () => {
  if (chartRef1.value) {
    chart1 ??= echarts.init(chartRef1.value)
    chart1.setOption({
      title: {
        text: "未出账订单占比",
        left: "center",
        top: 10,
        textStyle: { fontSize: 14, color: "#333" }
      },
      series: [
        {
          type: "pie",
          radius: ["50%", "70%"],
          center: ["50%", "55%"],
          avoidLabelOverlap: false,
          itemStyle: { borderRadius: 10, borderColor: "#fff", borderWidth: 2 },
          label: {
            show: true,
            position: "center",
            formatter: `${summaryData.value.unpaidOrderPercentage}%`,
            fontSize: 20,
            fontWeight: "bold",
            color: "#333"
          },
          emphasis: {
            label: { show: true, fontSize: 24, fontWeight: "bold" }
          },
          data: [
            {
              value: summaryData.value.unpaidOrderPercentage,
              name: "未出账",
              itemStyle: { color: "rgba(103, 194, 58, 0.8)" }
            },
            {
              value: 100 - summaryData.value.unpaidOrderPercentage,
              name: "已出账",
              itemStyle: { color: "rgba(103, 194, 58, 0.2)" }
            }
          ]
        }
      ]
    })
  }
}

// 初始化未出账金额饼图
const initAmountChart = () => {
  if (chartRef2.value) {
    chart2 ??= echarts.init(chartRef2.value)
    chart2.setOption({
      title: {
        text: "未出账金额占比",
        left: "center",
        top: 10,
        textStyle: { fontSize: 14, color: "#333" }
      },
      series: [
        {
          type: "pie",
          radius: ["50%", "70%"],
          center: ["50%", "55%"],
          avoidLabelOverlap: false,
          itemStyle: { borderRadius: 10, borderColor: "#fff", borderWidth: 2 },
          label: {
            show: true,
            position: "center",
            formatter: `${summaryData.value.unpaidAmountPercentage}%`,
            fontSize: 20,
            fontWeight: "bold",
            color: "#333"
          },
          emphasis: {
            label: { show: true, fontSize: 24, fontWeight: "bold" }
          },
          data: [
            {
              value: summaryData.value.unpaidAmountPercentage,
              name: "未出账",
              itemStyle: { color: "rgba(230, 162, 60, 0.8)" }
            },
            {
              value: 100 - summaryData.value.unpaidAmountPercentage,
              name: "已出账",
              itemStyle: { color: "rgba(230, 162, 60, 0.2)" }
            }
          ]
        }
      ]
    })
  }
}
</script>

<template>
  <div class="dashboard-container">
    <!-- 中间区域 -->
    <div class="main-content">
      <!-- 左侧面板 -->
      <div class="left-panel">
        <!-- 未出账订单卡片 -->
        <div class="stat-card order-card">
          <div class="card-title-bar">未出账订单</div>
          <div class="card-content">
            <div ref="chartRef1" class="chart-container" />
            <div class="stat-info">
              <!-- <div class="stat-item">
                <span class="stat-label">总订单数</span>
                <span class="stat-value">{{ formatNumber(summaryData.totalOrderCount) }}</span>
              </div> -->
              <div class="stat-item">
                <span class="stat-label">未出账订单数</span>
                <span class="stat-value">{{ formatNumber(summaryData.unpaidOrderCount) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 未出账金额卡片 -->
        <div class="stat-card amount-card">
          <div class="card-title-bar">未出账金额</div>
          <div class="card-content">
            <div ref="chartRef2" class="chart-container" />
            <div class="stat-info">
              <!-- <div class="stat-item">
                <span class="stat-label">总金额</span>
                <span class="stat-value">{{ formatNumber(summaryData.totalAmountNum) }}</span>
              </div> -->
              <div class="stat-item">
                <span class="stat-label">未出账金额</span>
                <span class="stat-value">{{ formatNumber(summaryData.unpaidAmountNum) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 中间地图区域 -->
      <div class="center-panel">
        <!-- 顶部汇总数据 -->
        <div class="summary-numbers">
          <div class="summary-item">
            <div class="summary-icon order-icon">
              <el-icon size="24"><Tickets /></el-icon>
            </div>
            <div class="summary-content">
              <div class="summary-label">累计订单数</div>
              <div class="summary-value">{{ summaryData.totalOrders }}</div>
            </div>
          </div>
          <div class="summary-item">
            <div class="summary-icon amount-icon">
              <el-icon size="24"><Money /></el-icon>
            </div>
            <div class="summary-content">
              <div class="summary-label">累计金额</div>
              <div class="summary-value">{{ summaryData.totalAmount }}</div>
            </div>
          </div>
        </div>
        <div class="map-wrapper">
          <div class="map-header">
            <el-button v-if="currentMap.parent" type="primary" link :disabled="mapLoading" @click="goBack">
              <el-icon><Back /></el-icon> 返回上级
            </el-button>
            <el-button v-if="currentMap.level === 'city'" link :disabled="mapLoading" @click="navigate(100000)"
              >返回全国</el-button
            >
            <span class="map-title">{{ currentMap.name }}</span>
            <span v-if="currentMap.boundaryNote">{{ currentMap.boundaryNote }}</span>
            <span v-if="mapLoading" role="status">地图加载中…</span>
            <span v-if="mapError" role="alert"
              >{{ mapError }} <el-button link @click="navigate(requestedAdcode)">重试</el-button></span
            >
          </div>
          <div ref="mapRef" class="map-container" />
        </div>
      </div>

      <!-- 右侧面板 -->
      <div class="right-panel">
        <div class="stat-card issued-card">
          <div class="card-title-bar">已出账数据</div>
          <div class="card-content">
            <div class="issued-stat">
              <div class="issued-icon difference-icon">
                <el-icon size="20"><Document /></el-icon>
              </div>
              <div class="issued-info">
                <div class="issued-label">差异订单总数</div>
                <div class="issued-value">{{ formatNumber(summaryData.differenceOrderTotal) }}</div>
              </div>
            </div>
            <div class="issued-stat">
              <div class="issued-icon invoice-icon">
                <el-icon size="20"><Tickets /></el-icon>
              </div>
              <div class="issued-info">
                <div class="issued-label">差异发票总数</div>
                <div class="issued-value">{{ formatNumber(summaryData.differenceInvoiceTotal) }}</div>
              </div>
            </div>

            <div class="detail-list">
              <div class="detail-item">
                <div class="detail-icon flight-icon">
                  <el-icon size="16"><Position /></el-icon>
                </div>
                <div class="detail-value">{{ formatNumber(summaryData.flightDifferenceOrders) }}</div>
                <div class="detail-label">机票差异订单数</div>
              </div>
              <div class="detail-item">
                <div class="detail-icon flight-icon">
                  <el-icon size="16"><Position /></el-icon>
                </div>
                <div class="detail-value">{{ formatNumber(summaryData.flightDifferenceInvoices) }}</div>
                <div class="detail-label">机票差异发票数</div>
              </div>
              <div class="detail-item">
                <div class="detail-icon hotel-icon">
                  <el-icon size="16"><OfficeBuilding /></el-icon>
                </div>
                <div class="detail-value">{{ formatNumber(summaryData.hotelDifferenceOrders) }}</div>
                <div class="detail-label">酒店差异订单数</div>
              </div>
              <div class="detail-item">
                <div class="detail-icon hotel-icon">
                  <el-icon size="16"><OfficeBuilding /></el-icon>
                </div>
                <div class="detail-value">{{ formatNumber(summaryData.hotelDifferenceInvoices) }}</div>
                <div class="detail-label">酒店差异发票数</div>
              </div>
              <div class="detail-item">
                <div class="detail-icon train-icon">
                  <el-icon size="16"><Van /></el-icon>
                </div>
                <div class="detail-value">{{ formatNumber(summaryData.trainDifferenceOrders) }}</div>
                <div class="detail-label">火车票差异订单数</div>
              </div>
              <div class="detail-item">
                <div class="detail-icon train-icon">
                  <el-icon size="16"><Van /></el-icon>
                </div>
                <div class="detail-value">{{ formatNumber(summaryData.trainDifferenceInvoices) }}</div>
                <div class="detail-label">火车票差异发票数</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.dashboard-container {
  height: 100%;
  overflow: hidden;
  background: linear-gradient(180deg, #f0faf5 0%, #e8f5e9 100%);
  padding: 16px;
  box-sizing: border-box;
}

.title-banner {
  background: linear-gradient(90deg, #00ae78, #33c495);
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 20px;
  text-align: center;
  position: relative;
  overflow: hidden;

  &::before,
  &::after {
    content: "";
    position: absolute;
    top: 0;
    width: 100px;
    height: 100%;
    background: rgba(255, 255, 255, 0.1);
    transform: skewX(-20deg);
  }

  &::before {
    left: -20px;
  }

  &::after {
    right: -20px;
  }
}

.title-text {
  color: #fff;
  font-size: 32px;
  font-weight: bold;
  letter-spacing: 8px;
  margin: 0;
}

.main-content {
  display: flex;
  gap: 20px;
  height: calc(100vh - 60px);
  overflow: hidden;
}

.left-panel,
.right-panel {
  flex: 0 0 300px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow: hidden;
  min-height: 0;
}

.center-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow: hidden;
}

.stat-card {
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.card-title-bar {
  background: linear-gradient(90deg, #00ae78, #33c495);
  color: #fff;
  padding: 12px 20px;
  font-size: 16px;
  font-weight: bold;
}

.card-content {
  padding: 20px;
  flex: 1;
  overflow: auto;
}

.chart-container {
  height: 160px;
  width: 100%;
  flex-shrink: 0;
}

.stat-info {
  margin-top: 15px;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px dashed #eee;

  &:last-child {
    border-bottom: none;
  }
}

.stat-label {
  font-size: 14px;
  color: #666;
}

.stat-value {
  font-size: 16px;
  font-weight: bold;
  color: #00ae78;
}

.amount-card .stat-value {
  color: #e6a23c;
}

.summary-numbers {
  display: flex;
  gap: 16px;
  flex-shrink: 0;
}

.summary-item {
  flex: 1;
  background: #fff;
  border-radius: 8px;
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.summary-icon {
  width: 50px;
  height: 50px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.order-icon {
  background: linear-gradient(135deg, #00ae78, #33c495);
}

.amount-icon {
  background: linear-gradient(135deg, #e6a23c, #f0c78a);
}

.summary-content {
  flex: 1;
}

.summary-label {
  font-size: 14px;
  color: #666;
  margin-bottom: 5px;
}

.summary-value {
  font-size: 24px;
  font-weight: bold;
  color: #333;
}

.map-wrapper {
  flex: 1;
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.map-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 0;
  flex-shrink: 0;
}

.map-title {
  font-size: 16px;
  font-weight: bold;
  color: #333;
}

.map-container {
  width: 100%;
  flex: 1;
  min-height: 0;
}

.issued-card {
  flex: 1;
}

.issued-stat {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 15px 0;
  border-bottom: 1px solid #eee;

  &:last-child {
    border-bottom: none;
  }
}

.issued-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.difference-icon {
  background: linear-gradient(135deg, #00ae78, #33c495);
}

.invoice-icon {
  background: linear-gradient(135deg, #e6a23c, #f0c78a);
}

.issued-info {
  flex: 1;
}

.issued-label {
  font-size: 14px;
  color: #666;
}

.issued-value {
  font-size: 20px;
  font-weight: bold;
  color: #333;
}

.detail-list {
  margin-top: 20px;
}

.detail-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px dashed #eee;

  &:last-child {
    border-bottom: none;
  }
}

.detail-icon {
  width: 30px;
  height: 30px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 14px;
}

.flight-icon {
  background: linear-gradient(135deg, #00ae78, #33c495);
}

.hotel-icon {
  background: linear-gradient(135deg, #e6a23c, #f0c78a);
}

.train-icon {
  background: linear-gradient(135deg, #409eff, #79bbff);
}

.detail-value {
  flex: 1;
  font-size: 18px;
  font-weight: bold;
  color: #333;
  text-align: right;
}

.detail-label {
  font-size: 12px;
  color: #999;
  width: 100px;
}

.city-dialog {
  :deep(.el-dialog) {
    border-radius: 12px;
    overflow: hidden;
  }

  :deep(.el-dialog__header) {
    background: linear-gradient(90deg, #00ae78, #33c495);
    padding: 20px;
    margin: 0;

    .el-dialog__title {
      color: #fff;
      font-size: 18px;
      font-weight: bold;
    }

    .el-dialog__headerbtn .el-dialog__close {
      color: #fff;
    }
  }
}

.city-content {
  padding: 20px;
}

.city-summary {
  display: flex;
  gap: 30px;
  margin-bottom: 30px;
  padding: 20px;
  background: linear-gradient(135deg, #f0faf5, #e8f5e9);
  border-radius: 8px;
}

.city-stat {
  flex: 1;
  text-align: center;
}

.city-stat-label {
  display: block;
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
}

.city-stat-value {
  font-size: 24px;
  font-weight: bold;
  color: #00ae78;
}

.city-list {
  background: #fff;
  border-radius: 8px;
  padding: 20px;
  border: 1px solid #eee;
}

.city-list-title {
  font-size: 16px;
  font-weight: bold;
  color: #333;
  margin-bottom: 15px;
  padding-bottom: 10px;
  border-bottom: 1px solid #eee;
}

.city-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px dashed #eee;
  color: #00ae78;
  transition: background 0.2s;

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: #f5f5f5;
    margin: 0 -20px;
    padding: 12px 20px;
  }

  span {
    color: #333;
    font-size: 14px;
  }
}
</style>
