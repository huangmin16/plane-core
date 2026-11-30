# 可移植 Dashboard 组件

将整个 `Dashboard` 文件夹复制到目标项目即可，内部全部使用相对引用，不依赖本项目的路径别名、路由、Pinia 或业务 HTTP 客户端。实际业务接口由调用方提供。

## 目录与依赖

```text
Dashboard/
├── index.ts              # 组件、示例数据和类型的统一导出
├── index.vue             # 首页 UI 和图表逻辑，包含样式
├── types.ts              # 全部业务数据及事件类型
├── data.ts               # 原首页完整示例数据
├── maps.ts               # 地图加载与业务数据匹配
├── Demo.vue              # 可以直接挂载的使用示例
├── assets/maps/          # 399 份地图及 manifest.json
├── assets/overrides/     # 雄安三县原始边界，供离线重建
├── scripts/download-maps.py
└── README.md
```

目标项目需要 Vue 3、TypeScript 和支持 Vue 单文件组件的 Vite 构建配置。依赖：`vue`、`echarts`、`element-plus`、`@element-plus/icons-vue`；编译 SCSS 需要开发依赖 `sass`。当前项目验证版本：Vue 3.5、ECharts 6、Element Plus 2.8、Vite 5。组件内部直接导入 Element Plus 按钮、图标及 CSS，不需要全局注册。

```sh
npm install vue echarts element-plus @element-plus/icons-vue
npm install -D sass
```

## 最简使用

以下示例假设 `Dashboard` 文件夹与调用页面位于同一目录：

```vue
<script setup lang="ts">
import { ref } from "vue"
import { Dashboard, demoData, type DashboardData } from "./Dashboard"

const data = ref<DashboardData>(JSON.parse(JSON.stringify(demoData)))
const adcode = ref(100000)
</script>

<template>
  <Dashboard v-model:adcode="adcode" :data="data" />
</template>
```

也可直接导入 `./Dashboard/Demo.vue` 查看示例。`demoData` 是展示用数据，应复制后修改，或整体替换为真实接口数据。

## 业务接口接入

```vue
<script setup lang="ts">
import { ref, onMounted } from "vue"
import { Dashboard, type DashboardData } from "./Dashboard"

// 由外部业务层提供实际请求函数，返回约定的数据结构。
const props = defineProps<{ loadData: () => Promise<DashboardData> }>()
const data = ref<DashboardData>()
const adcode = ref(100000)
const error = ref("")
onMounted(async () => {
  try {
    data.value = await props.loadData()
  } catch {
    error.value = "统计数据加载失败"
  }
})
</script>

<template>
  <Dashboard v-if="data" v-model:adcode="adcode" :data="data" />
  <p v-else>{{ error || "加载中…" }}</p>
</template>
```

## 数据接口

完整类型见同目录 `types.ts`，也可通过 `index.ts` 统一导入。

- `data.summary`：累计订单/金额、未出账占比与数量、各类差异统计，字段沿用原首页。占比使用 0–100 的数值；数值字段应为有效数字。
- `data.regions`：省、市、区县的业务数据树，每项含 `adcode`、`name`、`orders`、`amount`、`children`。建议提供数字行政区代码；不提供代码时按同级完整名称匹配。提供了代码时不会再模糊匹配名称。
- 数据缺失的区域显示“暂无数据”，仍可下钻；地图导航不依赖是否存在业务数据。
- 替换或修改 `data` 会更新数字、饼图与当前层级的地图数据。组件不会自行将子级数据汇总为上级，汇总口径由业务接口决定。

例如广东省 → 广州市 → 天河区：

```ts
const regions = [
  {
    adcode: 440000,
    name: "广东省",
    orders: 100,
    amount: 20000,
    children: [
      {
        adcode: 440100,
        name: "广州市",
        orders: 60,
        amount: 12000,
        children: [{ adcode: 440106, name: "天河区", orders: 20, amount: 4000 }]
      }
    ]
  }
]
```

## 地图与事件

- 默认 `adcode=100000` 显示全国；`440000` 显示广东省；`440100` 显示广州市区县。可直接传入已收录的省、市代码，不必从全国进入。
- 点击省、市下钻；市级止于区县展示。直辖市、港澳按数据源直接展示区县，不虚构市级中间层。台湾目前只有省级轮廓。无区县细分的市级区域使用本级轮廓。
- `update:adcode`：地图成功切换后通知外部，可配合 `v-model:adcode`。
- `region-change`：成功切换后的 `{ adcode, name, level, parent }`，可用于外部加载相应业务数据。
- `region-click`：`{ adcode, name, data? }`，包含末级区域的点击。
- `map-error`：本地地图读取失败的 `Error`；保留上一张地图并显示重试按钮。

## 本地地图资源

`assets/maps` 包含 399 份 GeoJSON：全国 1 份、省级 34 份、市级展示 364 份（含数据源标为 city 的省直辖行政单位，以及本地补充的雄安新区），另有导航清单 `manifest.json`，总计约 26 MB。通过相对于当前模块的 `new URL(..., import.meta.url)` 加载，Vite 自动处理资源路径及部署 base，运行时按需读取，不访问外部地图服务。不需要复制到 `public` 或配置额外的拷贝插件。

迁移到其他构建工具时，需要该工具支持动态 `new URL` 本地资源打包；本组件已在 Vite 项目验证。组件需要浏览器环境，SSR 项目请仅在客户端挂载。

来源为原首页使用的 [阿里云 DataV 行政边界](https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json)，下载时间记录在 `manifest.json`。这是源数据快照，行政区名称与边界以该快照为准。

维护脚本：在本文件夹内运行 `python scripts/download-maps.py`。脚本始终写入本文件夹的 `assets/maps`，与执行时的工作目录无关。并发下载并校验 GeoJSON，已有文件会复用；需要刷新某区域时先移走对应 JSON 后重跑。优先下载带下级边界的 `_full.json`，源站没有该文件时尝试本级轮廓。只有全部下载成功才生成清单。

### 雄安新区补充说明

原 DataV 快照未单列雄安，`133100_full.json` 和 `133100.json` 在核查时均返回 404。本地使用 `133100` 作为雄安的展示入口，对应河北省下一级；[雄安官网说明该代码已用于户籍管理和城市治理](https://www.xiongan.gov.cn/2023-11/01/c_1212295926.htm)。

本组件将快照中的容城县（130629）、安新县（130632）、雄县（130638）边界合并为“三县展示范围”，可点击下钻，也可传入 `adcode=133100` 直接打开。保定展示范围同步移除三县，避免重复着色。县代码沿用原快照，接口需按以上代码或完整名称匹配；这不是对最新县级行政代码的声明。示例统计均为 0 占位，真实金额和订单由接口提供。

**该合成边界不是雄安新区完整规划范围。** [官方介绍](https://www.xiongan.gov.cn/dmxa/)中的规划范围还包括周边部分乡镇。本次没有推算这些乡镇的边界。页面和提示框标注了范围说明；原县界保存在 `assets/overrides/xiongan-counties.json`，生成方式和来源记录在 manifest 的 `overlays` 字段。

地图维护需要先执行 `python -m pip install -r scripts/requirements.txt`（Shapely 仅用于离线生成，不影响前端部署）。`download-maps.py` 会自动重新应用该补充规则；也可运行 `python scripts/xiongan_overlay.py` 离线重建，不需要重新下载，重复执行不会叠加区域。
