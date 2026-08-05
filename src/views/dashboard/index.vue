<script lang="ts" setup>
import { ref, onMounted, onBeforeUnmount, watch } from "vue"
import * as echarts from "echarts"
import { useAppStore } from "@/store/modules/app"
import { useRouter } from "vue-router"
import { ElMessage } from "element-plus"

const router = useRouter()

// 数据
const summaryData = ref({
  totalOrders: "3,537,902,33",
  totalAmount: "5,683,393,33",
  unpaidOrderPercentage: 40.5,
  unpaidAmountPercentage: 40.5,
  totalOrderCount: 327371932,
  unpaidOrderCount: 100371932,
  totalAmountNum: 327371932,
  unpaidAmountNum: 327371932,
  differenceOrderTotal: 73817318376,
  differenceInvoiceTotal: 6342306,
  flightDifferenceOrders: 73817318376,
  flightDifferenceInvoices: 3376,
  hotelDifferenceOrders: 8376,
  hotelDifferenceInvoices: 76,
  trainDifferenceOrders: 373318376,
  trainDifferenceInvoices: 18376
})

// 当前选中的省份
const selectedProvince = ref<string | null>(null)
const showCityDialog = ref(false)
const currentCityData = ref<any>(null)

// 模拟省份数据
const provinceData: Record<string, any> = {
  北京市: {
    adcode: 110000,
    orders: 12580,
    amount: 8965000,
    cities: [
      { name: "东城区", orders: 3200, amount: 2100000 },
      { name: "西城区", orders: 2800, amount: 1900000 },
      { name: "朝阳区", orders: 4100, amount: 3200000 },
      { name: "海淀区", orders: 2480, amount: 1765000 }
    ]
  },
  上海市: {
    adcode: 310000,
    orders: 11200,
    amount: 7850000,
    cities: [
      { name: "黄浦区", orders: 2100, amount: 1500000 },
      { name: "徐汇区", orders: 2800, amount: 1900000 },
      { name: "长宁区", orders: 3200, amount: 2200000 },
      { name: "静安区", orders: 3100, amount: 2250000 }
    ]
  },
  广东省: {
    adcode: 440000,
    orders: 18900,
    amount: 12500000,
    cities: [
      { name: "广州市", orders: 6200, amount: 4100000 },
      { name: "深圳市", orders: 7100, amount: 4800000 },
      { name: "珠海市", orders: 2800, amount: 1900000 },
      { name: "佛山市", orders: 2800, amount: 1700000 }
    ]
  },
  浙江省: {
    adcode: 330000,
    orders: 15600,
    amount: 10200000,
    cities: [
      { name: "杭州市", orders: 5200, amount: 3400000 },
      { name: "宁波市", orders: 4100, amount: 2700000 },
      { name: "温州市", orders: 3500, amount: 2300000 },
      { name: "嘉兴市", orders: 2800, amount: 1800000 }
    ]
  },
  江苏省: {
    adcode: 320000,
    orders: 16800,
    amount: 11000000,
    cities: [
      { name: "南京市", orders: 5100, amount: 3300000 },
      { name: "苏州市", orders: 4800, amount: 3200000 },
      { name: "无锡市", orders: 3900, amount: 2600000 },
      { name: "常州市", orders: 3000, amount: 1900000 }
    ]
  },
  四川省: {
    adcode: 510000,
    orders: 9800,
    amount: 6500000,
    cities: [
      { name: "成都市", orders: 4200, amount: 2800000 },
      { name: "绵阳市", orders: 2100, amount: 1400000 },
      { name: "德阳市", orders: 1800, amount: 1200000 },
      { name: "宜宾市", orders: 1700, amount: 1100000 }
    ]
  },
  湖北省: {
    adcode: 420000,
    orders: 8500,
    amount: 5600000,
    cities: [
      { name: "武汉市", orders: 3800, amount: 2500000 },
      { name: "宜昌市", orders: 1800, amount: 1200000 },
      { name: "襄阳市", orders: 1600, amount: 1100000 },
      { name: "荆州市", orders: 1300, amount: 800000 }
    ]
  },
  湖南省: {
    adcode: 430000,
    orders: 7900,
    amount: 5200000,
    cities: [
      { name: "长沙市", orders: 3200, amount: 2100000 },
      { name: "株洲市", orders: 1800, amount: 1200000 },
      { name: "湘潭市", orders: 1600, amount: 1100000 },
      { name: "衡阳市", orders: 1300, amount: 800000 }
    ]
  },
  山东省: {
    adcode: 370000,
    orders: 14200,
    amount: 9500000,
    cities: [
      { name: "济南市", orders: 4100, amount: 2700000 },
      { name: "青岛市", orders: 3800, amount: 2500000 },
      { name: "烟台市", orders: 3500, amount: 2400000 },
      { name: "潍坊市", orders: 2800, amount: 1900000 }
    ]
  },
  河南省: {
    adcode: 410000,
    orders: 11800,
    amount: 7800000,
    cities: [
      { name: "郑州市", orders: 4200, amount: 2800000 },
      { name: "洛阳市", orders: 2800, amount: 1900000 },
      { name: "开封市", orders: 2600, amount: 1700000 },
      { name: "新乡市", orders: 2200, amount: 1400000 }
    ]
  },
  河北省: {
    adcode: 130000,
    orders: 9200,
    amount: 6100000,
    cities: [
      { name: "石家庄市", orders: 3100, amount: 2100000 },
      { name: "唐山市", orders: 2400, amount: 1600000 },
      { name: "保定市", orders: 2000, amount: 1300000 },
      { name: "邯郸市", orders: 1700, amount: 1100000 }
    ]
  },
  山西省: {
    adcode: 140000,
    orders: 6800,
    amount: 4500000,
    cities: [
      { name: "太原市", orders: 2400, amount: 1600000 },
      { name: "大同市", orders: 1600, amount: 1100000 },
      { name: "长治市", orders: 1500, amount: 1000000 },
      { name: "临汾市", orders: 1300, amount: 800000 }
    ]
  },
  陕西省: {
    adcode: 610000,
    orders: 7500,
    amount: 5000000,
    cities: [
      { name: "西安市", orders: 3200, amount: 2100000 },
      { name: "咸阳市", orders: 1800, amount: 1200000 },
      { name: "宝鸡市", orders: 1400, amount: 900000 },
      { name: "渭南市", orders: 1100, amount: 800000 }
    ]
  },
  安徽省: {
    adcode: 340000,
    orders: 8800,
    amount: 5900000,
    cities: [
      { name: "合肥市", orders: 3500, amount: 2300000 },
      { name: "芜湖市", orders: 2100, amount: 1400000 },
      { name: "蚌埠市", orders: 1800, amount: 1200000 },
      { name: "马鞍山市", orders: 1400, amount: 1000000 }
    ]
  },
  福建省: {
    adcode: 350000,
    orders: 9500,
    amount: 6300000,
    cities: [
      { name: "福州市", orders: 3200, amount: 2100000 },
      { name: "厦门市", orders: 2800, amount: 1900000 },
      { name: "泉州市", orders: 2100, amount: 1400000 },
      { name: "漳州市", orders: 1400, amount: 900000 }
    ]
  },
  江西省: {
    adcode: 360000,
    orders: 6200,
    amount: 4100000,
    cities: [
      { name: "南昌市", orders: 2400, amount: 1600000 },
      { name: "赣州市", orders: 1600, amount: 1100000 },
      { name: "九江市", orders: 1200, amount: 800000 },
      { name: "上饶市", orders: 1000, amount: 600000 }
    ]
  },
  辽宁省: {
    adcode: 210000,
    orders: 8200,
    amount: 5500000,
    cities: [
      { name: "沈阳市", orders: 3100, amount: 2100000 },
      { name: "大连市", orders: 2400, amount: 1600000 },
      { name: "鞍山市", orders: 1500, amount: 1000000 },
      { name: "抚顺市", orders: 1200, amount: 800000 }
    ]
  },
  吉林省: {
    adcode: 220000,
    orders: 5100,
    amount: 3400000,
    cities: [
      { name: "长春市", orders: 2100, amount: 1400000 },
      { name: "吉林市", orders: 1200, amount: 800000 },
      { name: "四平市", orders: 1000, amount: 700000 },
      { name: "通化市", orders: 800, amount: 500000 }
    ]
  },
  黑龙江省: {
    adcode: 230000,
    orders: 5800,
    amount: 3900000,
    cities: [
      { name: "哈尔滨市", orders: 2400, amount: 1600000 },
      { name: "齐齐哈尔市", orders: 1400, amount: 900000 },
      { name: "牡丹江市", orders: 1100, amount: 800000 },
      { name: "佳木斯市", orders: 900, amount: 600000 }
    ]
  },
  内蒙古自治区: {
    adcode: 150000,
    orders: 4500,
    amount: 3000000,
    cities: [
      { name: "呼和浩特市", orders: 1600, amount: 1100000 },
      { name: "包头市", orders: 1200, amount: 800000 },
      { name: "鄂尔多斯市", orders: 1000, amount: 700000 },
      { name: "赤峰市", orders: 700, amount: 400000 }
    ]
  },
  新疆维吾尔自治区: {
    adcode: 650000,
    orders: 3800,
    amount: 2500000,
    cities: [
      { name: "乌鲁木齐市", orders: 1500, amount: 1000000 },
      { name: "克拉玛依市", orders: 800, amount: 500000 },
      { name: "吐鲁番市", orders: 800, amount: 500000 },
      { name: "哈密市", orders: 700, amount: 500000 }
    ]
  },
  西藏自治区: {
    adcode: 540000,
    orders: 1200,
    amount: 800000,
    cities: [
      { name: "拉萨市", orders: 500, amount: 300000 },
      { name: "日喀则市", orders: 300, amount: 200000 },
      { name: "昌都市", orders: 200, amount: 150000 },
      { name: "林芝市", orders: 200, amount: 150000 }
    ]
  },
  宁夏回族自治区: {
    adcode: 640000,
    orders: 2100,
    amount: 1400000,
    cities: [
      { name: "银川市", orders: 800, amount: 500000 },
      { name: "石嘴山市", orders: 500, amount: 300000 },
      { name: "吴忠市", orders: 500, amount: 300000 },
      { name: "固原市", orders: 300, amount: 300000 }
    ]
  },
  广西壮族自治区: {
    adcode: 450000,
    orders: 7200,
    amount: 4800000,
    cities: [
      { name: "南宁市", orders: 2800, amount: 1900000 },
      { name: "柳州市", orders: 1800, amount: 1200000 },
      { name: "桂林市", orders: 1500, amount: 1000000 },
      { name: "梧州市", orders: 1100, amount: 700000 }
    ]
  },
  云南省: {
    adcode: 530000,
    orders: 6500,
    amount: 4300000,
    cities: [
      { name: "昆明市", orders: 2600, amount: 1700000 },
      { name: "曲靖市", orders: 1500, amount: 1000000 },
      { name: "玉溪市", orders: 1300, amount: 900000 },
      { name: "大理市", orders: 1100, amount: 700000 }
    ]
  },
  贵州省: {
    adcode: 520000,
    orders: 4800,
    amount: 3200000,
    cities: [
      { name: "贵阳市", orders: 1800, amount: 1200000 },
      { name: "遵义市", orders: 1200, amount: 800000 },
      { name: "六盘水市", orders: 1000, amount: 700000 },
      { name: "安顺市", orders: 800, amount: 500000 }
    ]
  },
  甘肃省: {
    adcode: 620000,
    orders: 3500,
    amount: 2300000,
    cities: [
      { name: "兰州市", orders: 1400, amount: 900000 },
      { name: "天水市", orders: 800, amount: 500000 },
      { name: "白银市", orders: 700, amount: 500000 },
      { name: "庆阳市", orders: 600, amount: 400000 }
    ]
  },
  青海省: {
    adcode: 630000,
    orders: 1800,
    amount: 1200000,
    cities: [
      { name: "西宁市", orders: 700, amount: 500000 },
      { name: "海东市", orders: 400, amount: 300000 },
      { name: "海北州", orders: 350, amount: 200000 },
      { name: "海南州", orders: 350, amount: 200000 }
    ]
  },
  海南省: {
    adcode: 460000,
    orders: 3200,
    amount: 2100000,
    cities: [
      { name: "海口市", orders: 1200, amount: 800000 },
      { name: "三亚市", orders: 900, amount: 600000 },
      { name: "三沙市", orders: 600, amount: 400000 },
      { name: "儋州市", orders: 500, amount: 300000 }
    ]
  },
  台湾省: { adcode: 710000, orders: 0, amount: 0, cities: [] },
  香港特别行政区: { adcode: 810000, orders: 0, amount: 0, cities: [] },
  澳门特别行政区: { adcode: 820000, orders: 0, amount: 0, cities: [] },
  重庆市: {
    adcode: 500000,
    orders: 8900,
    amount: 5900000,
    cities: [
      { name: "渝中区", orders: 2200, amount: 1500000 },
      { name: "江北区", orders: 2100, amount: 1400000 },
      { name: "南岸区", orders: 2400, amount: 1600000 },
      { name: "九龙坡区", orders: 2200, amount: 1400000 }
    ]
  },
  天津市: {
    adcode: 120000,
    orders: 6500,
    amount: 4300000,
    cities: [
      { name: "和平区", orders: 1500, amount: 1000000 },
      { name: "河东区", orders: 1600, amount: 1100000 },
      { name: "河西区", orders: 1800, amount: 1200000 },
      { name: "南开区", orders: 1600, amount: 1000000 }
    ]
  }
}

// 图表实例
let chart1: echarts.ECharts | null = null
let chart2: echarts.ECharts | null = null
let mapChart: echarts.ECharts | null = null
const chartRef1 = ref<HTMLElement | null>(null)
const chartRef2 = ref<HTMLElement | null>(null)
const mapRef = ref<HTMLElement | null>(null)

// 地图层级状态
const currentMapLevel = ref<"china" | "province">("china")
const currentProvinceName = ref<string>("")

// 初始化未出账订单饼图
const initOrderChart = () => {
  if (chartRef1.value) {
    chart1 = echarts.init(chartRef1.value)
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
    chart2 = echarts.init(chartRef2.value)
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

// 初始化中国地图
const initChinaMap = async () => {
  if (!mapRef.value) return

  let chinaJson: any
  try {
    const response = await fetch("https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json")
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    chinaJson = await response.json()
    if (!chinaJson || !chinaJson.features) throw new Error("地图数据格式错误")
    echarts.registerMap("china", chinaJson)
  } catch (error) {
    console.error("加载中国地图失败:", error)
    ElMessage.error("加载地图数据失败，请检查网络连接")
    return
  }

  if (mapChart) mapChart.dispose()
  mapChart = echarts.init(mapRef.value)
  currentMapLevel.value = "china"
  currentProvinceName.value = ""

  // 收集所有金额用于计算深浅
  const allAmounts = Object.values(provinceData).map((p: any) => p.amount || 0)
  const maxAmount = Math.max(...allAmounts)

  const mapData = chinaJson.features.map((f: any) => {
    const name = f.properties.name
    const amount = provinceData[name]?.amount || 0
    const ratio = maxAmount > 0 ? amount / maxAmount : 0
    const opacity = 0.15 + ratio * 0.65
    return {
      name,
      value: amount,
      itemStyle: {
        areaColor: `rgba(0,174,120,${opacity.toFixed(2)})`,
        borderColor: "#fff",
        borderWidth: 1
      }
    }
  })

  mapChart.setOption({
    tooltip: {
      trigger: "item",
      backgroundColor: "#fff",
      borderColor: "#ddd",
      borderWidth: 1,
      textStyle: { color: "#333" },
      formatter: function (params: any) {
        const name = params.name || ""
        const data = provinceData[name]
        if (data) {
          return (
            '<div style="padding:8px;line-height:1.8">' +
            '<div style="font-weight:bold;font-size:14px">' +
            name +
            "</div>" +
            "<div>累计订单数：" +
            formatNumber(data.orders) +
            "</div>" +
            "<div>累计订单金额：¥" +
            formatNumber(data.amount) +
            "</div>" +
            '<div style="color:#00ae78;font-size:12px">点击查看详情</div>' +
            "</div>"
          )
        }
        return '<div style="padding:8px"><b>' + name + "</b><br/>暂无数据</div>"
      }
    },
    series: [
      {
        type: "map",
        map: "china",
        roam: true,
        zoom: 1.2,
        label: { show: true, fontSize: 10, color: "#333" },
        emphasis: {
          itemStyle: { areaColor: "rgba(0,174,120,0.9)" },
          label: { show: true, color: "#333", fontSize: 12 }
        },
        data: mapData
      }
    ]
  })

  mapChart.on("click", (params: any) => {
    if (params.componentType === "series") {
      const provinceName = params.name
      const data = provinceData[provinceName]
      if (data && data.adcode) {
        drillToProvince(provinceName, data.adcode)
      }
    }
  })
}

// 下钻到省份地图
const drillToProvince = async (provinceName: string, adcode: number) => {
  if (!mapRef.value) return

  try {
    ElMessage.info(`正在加载${provinceName}地图...`)
    const response = await fetch(`https://geo.datav.aliyun.com/areas_v3/bound/${adcode}_full.json`)

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }

    const provinceJson = await response.json()

    if (!provinceJson || !provinceJson.features) {
      throw new Error("地图数据格式错误")
    }

    echarts.registerMap(`province_${adcode}`, provinceJson)

    if (mapChart) {
      mapChart.dispose()
    }
    mapChart = echarts.init(mapRef.value)
    currentMapLevel.value = "province"
    currentProvinceName.value = provinceName

    // 构建城市数据
    const cities = provinceData[provinceName]?.cities || []
    const allAmounts = cities.map((c: any) => c.amount || 0)
    const maxAmount = Math.max(...allAmounts, 1)

    const cityData =
      provinceJson.features?.map((feature: any) => {
        const cityName = feature.properties.name
        const cityInfo = cities.find((c: any) => c.name === cityName)
        const amount = cityInfo?.amount || 0
        const ratio = amount / maxAmount
        const opacity = 0.15 + ratio * 0.65
        return {
          name: cityName,
          value: amount,
          itemStyle: {
            areaColor: `rgba(0,174,120,${opacity.toFixed(2)})`,
            borderColor: "#fff",
            borderWidth: 1
          }
        }
      }) || []

    mapChart.setOption({
      tooltip: {
        trigger: "item",
        backgroundColor: "#fff",
        borderColor: "#ddd",
        borderWidth: 1,
        textStyle: { color: "#333" },
        formatter: function (params: any) {
          const name = params.name || ""
          const cityInfo = cities.find((c: any) => c.name === name)
          if (cityInfo) {
            return (
              '<div style="padding:8px;line-height:1.8">' +
              '<div style="font-weight:bold;font-size:14px">' +
              name +
              "</div>" +
              "<div>累计订单数：" +
              formatNumber(cityInfo.orders) +
              "</div>" +
              "<div>累计订单金额：¥" +
              formatNumber(cityInfo.amount) +
              "</div>" +
              "</div>"
            )
          }
          return '<div style="padding:8px"><b>' + name + "</b><br/>暂无数据</div>"
        }
      },
      series: [
        {
          type: "map",
          map: `province_${adcode}`,
          roam: true,
          label: { show: true, fontSize: 10, color: "#333" },
          emphasis: {
            itemStyle: { areaColor: "rgba(0,174,120,0.9)" },
            label: { show: true, color: "#333", fontSize: 12 }
          },
          data: cityData
        }
      ]
    })
  } catch (error) {
    console.error("加载省份地图失败:", error)
    ElMessage.error(`${provinceName}地图加载失败，请稍后重试`)
  }
}

// 返回中国地图
const backToChinaMap = () => {
  initChinaMap()
}

// 初始化地图
const initMap = async () => {
  await initChinaMap()
}

// 关闭弹窗
const closeDialog = () => {
  showCityDialog.value = false
  currentCityData.value = null
  selectedProvince.value = null
}

// 调整图表大小
const resizeCharts = () => {
  chart1?.resize()
  chart2?.resize()
  mapChart?.resize()
}

// 监听侧边栏状态变化
const appStore = useAppStore()
watch(
  () => appStore.sidebar.opened,
  () => {
    setTimeout(resizeCharts, 350)
  }
)

onMounted(() => {
  initOrderChart()
  initAmountChart()
  initMap()
  window.addEventListener("resize", resizeCharts)
})

onBeforeUnmount(() => {
  window.removeEventListener("resize", resizeCharts)
  chart1?.dispose()
  chart2?.dispose()
  mapChart?.dispose()
})

// 格式化数字
const formatNumber = (num: number): string => {
  return num.toLocaleString("zh-CN")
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
              <div class="summary-label">各省份累计订单数</div>
              <div class="summary-value">{{ summaryData.totalOrders }}</div>
            </div>
          </div>
          <div class="summary-item">
            <div class="summary-icon amount-icon">
              <el-icon size="24"><Money /></el-icon>
            </div>
            <div class="summary-content">
              <div class="summary-label">各省份累计金额</div>
              <div class="summary-value">{{ summaryData.totalAmount }}</div>
            </div>
          </div>
        </div>
        <div class="map-wrapper">
          <div class="map-header">
            <el-button v-if="currentMapLevel === 'province'" type="primary" link @click="backToChinaMap">
              <el-icon><Back /></el-icon> 返回全国
            </el-button>
            <!-- <span v-if="currentMapLevel === 'province'" class="map-title">{{ currentProvinceName }}</span> -->
            <!-- <span v-else class="map-title">中国地图</span> -->
          </div>
          <div ref="mapRef" class="map-container" />
        </div>
      </div>

      <!-- 省份详情弹窗 -->
      <el-dialog
        v-model="showCityDialog"
        :title="`${currentCityData?.name || ''} - 城市数据`"
        width="600px"
        :before-close="closeDialog"
        class="city-dialog"
      >
        <div v-if="currentCityData" class="city-content">
          <div class="city-summary">
            <div class="city-stat">
              <span class="city-stat-label">累计订单数</span>
              <span class="city-stat-value">{{ formatNumber(currentCityData.orders) }}</span>
            </div>
            <div class="city-stat">
              <span class="city-stat-label">累计金额</span>
              <span class="city-stat-value">¥ {{ formatNumber(currentCityData.amount) }}</span>
            </div>
          </div>
          <div class="city-list">
            <div class="city-list-title">主要城市</div>
            <div v-for="(city, index) in currentCityData.cities" :key="index" class="city-item">
              <el-icon size="16"><Location /></el-icon>
              <span>{{ city }}</span>
            </div>
          </div>
        </div>
        <template #footer>
          <el-button @click="closeDialog">关闭</el-button>
          <el-button type="primary" @click="router.push({ name: 'SettlementQuery' })">查看详情</el-button>
        </template>
      </el-dialog>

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
