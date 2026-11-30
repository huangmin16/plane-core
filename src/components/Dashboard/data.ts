import type { DashboardData } from "./types"

const provinces = {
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
      // 占位示例，实际统计由业务接口传入。
      {
        adcode: 133100,
        name: "雄安新区",
        orders: 0,
        amount: 0,
        children: [
          { adcode: 130629, name: "容城县", orders: 0, amount: 0 },
          { adcode: 130632, name: "安新县", orders: 0, amount: 0 },
          { adcode: 130638, name: "雄县", orders: 0, amount: 0 }
        ]
      },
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

export const demoData: DashboardData = {
  summary: {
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
  },
  regions: Object.entries(provinces).map(([name, region]) => ({
    name,
    adcode: region.adcode,
    orders: region.orders,
    amount: region.amount,
    children: region.cities
  }))
}
