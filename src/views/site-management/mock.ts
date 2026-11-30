import type { SiteData } from "./model"

// 页面演示数据，城市ID及代码仅用于测试，不作为预订数据源。
export function createMockSiteData(): SiteData {
  return {
    cities: [
      { id: "mock-city-1", code: "BJS", name: "北京", pinyin: "beijing", initials: "bj" },
      { id: "mock-city-2", code: "SHA", name: "上海", pinyin: "shanghai", initials: "sh" },
      { id: "mock-city-3", code: "CAN", name: "广州", pinyin: "guangzhou", initials: "gz" },
      { id: "mock-city-4", code: "SZX", name: "深圳", pinyin: "shenzhen", initials: "sz" },
      { id: "mock-city-5", code: "HGH", name: "杭州", pinyin: "hangzhou", initials: "hz" },
      { id: "mock-city-6", code: "CTU", name: "成都", pinyin: "chengdu", initials: "cd" },
      { id: "mock-city-7", code: "WUH", name: "武汉", pinyin: "wuhan", initials: "wh" },
      { id: "mock-city-8", code: "NKG", name: "南京", pinyin: "nanjing", initials: "nj" },
      { id: "mock-city-9", code: "", name: "汕头", pinyin: "shantou", initials: "st" },
      { id: "mock-city-10", code: "", name: "潮州", pinyin: "chaozhou", initials: "cz" },
      { id: "mock-city-11", code: "", name: "苏州", pinyin: "suzhou", initials: "sz" },
      { id: "mock-city-12", code: "JYA", name: "揭阳", pinyin: "jieyang", initials: "jy" }
    ],
    stations: [
      {
        id: "mock-station-1",
        code: "BJP",
        name: "北京站",
        enabled: true,
        locations: [{ city: "北京", district: "东城区" }]
      },
      {
        id: "mock-station-2",
        code: "VNP",
        name: "北京南站",
        enabled: true,
        locations: [{ city: "北京", district: "丰台区" }]
      },
      {
        id: "mock-station-3",
        code: "AOH",
        name: "上海虹桥站",
        enabled: true,
        locations: [{ city: "上海", district: "闵行区" }]
      },
      {
        id: "mock-station-4",
        code: "SHH",
        name: "上海站",
        enabled: false,
        locations: [{ city: "上海", district: "静安区" }]
      },
      {
        id: "mock-station-5",
        code: "IZQ",
        name: "广州南站",
        enabled: true,
        locations: [{ city: "广州", district: "番禺区" }]
      },
      {
        id: "mock-station-6",
        code: "IOQ",
        name: "深圳北站",
        enabled: true,
        locations: [{ city: "深圳", district: "龙华区" }]
      },
      {
        id: "mock-station-7",
        code: "HGH",
        name: "杭州东站",
        enabled: true,
        locations: [{ city: "杭州", district: "上城区" }]
      },
      {
        id: "mock-station-8",
        code: "ICW",
        name: "成都东站",
        enabled: true,
        locations: [{ city: "成都", district: "成华区" }]
      },
      {
        id: "mock-station-9",
        code: "WHN",
        name: "武汉站",
        enabled: false,
        locations: [{ city: "武汉", district: "洪山区" }]
      },
      {
        id: "mock-station-10",
        code: "NKH",
        name: "南京南站",
        enabled: true,
        locations: [{ city: "南京", district: "雨花台区" }]
      },
      {
        id: "mock-station-11",
        code: "CBQ",
        name: "潮汕站",
        enabled: true,
        locations: [
          { city: "潮州", district: "潮安区" },
          { city: "汕头", district: "" },
          { city: "揭阳", district: "" }
        ]
      },
      {
        id: "mock-station-12",
        code: "OHH",
        name: "苏州北站",
        enabled: false,
        locations: [{ city: "苏州", district: "相城区" }]
      }
    ]
  }
}
