# 12306 对账管理端接入

从侧栏「12306 对账管理」进入六个业务页面。未配置 `VITE_RAILWAY_API_BASE` 或使用 `npm run mock` 时，账户总览默认加载本月演示数据，费用页默认加载本月演示数据，其他页面默认加载昨日演示数据，报账提醒返回演示回执。演示数据仅保存在当前运行实例，日期为奇数日时日对账一致，偶数日有差异。正常环境通过现有登录请求通道调用业务后端。构建时设置 `VITE_RAILWAY_API_BASE` 指向企业后端的接口前缀，如 `/internal-api`，并由部署网关转发到实际服务。

## 页面与接口

| 页面           | 日期口径   | 能力                                                          | 资料                                                   |
| -------------- | ---------- | ------------------------------------------------------------- | ------------------------------------------------------ |
| 账户总览       | 账期       | 实时余额、累计充值、每日票款及服务费、每日余额、报账付款提醒  | 财务 §2.4、§2.7、§2.14–2.15、§2.20，报账提醒走内部系统 |
| 12306 对账     | 账期       | 按订票、改签、退票核对金额并分页，超管按账期提交已标记异常    | 财务 §2.1–2.5                                          |
| 票款与调用费用 | 账期       | 服务费日总额、账期总额、API 调用服务费、逐票明细及 API 日统计 | 财务 §2.6–2.8、§2.20、§2.22                            |
| 服务费发票     | 发票业务日 | 采集、申请开票、与存档比对、银行和子公司差异处理              | 取决于已签约的服务费发票渠道                           |
| 订单核对       | 订单日     | 逐订单取得车票，核对状态、车次、车站、上车日、票价            | 查询 §2.8                                              |
| 服务费核对     | 订单日     | 逐票核对出票服务费，提交通过或异常                            | 财务 §2.6、§2.9                                        |

电子发票管理类 v0.1 的申请、换开、查询以电子客票号和票务凭证类型为条件。服务费发票需要对接实际开票及日采集渠道。员工和成本中心资料可用于企业内映射，结算归属以本地银行／子公司主数据为准。报账提醒使用内部消息通道，财务 §2.10 是服务费已转账通知。

## 业务后端契约

- `GET /railway-reconciliation/{prepayment|settlement|daily-fees|invoices|orders|service-fees}` 接收 `date`（`yyyyMMdd`），在项目响应包络 `{ code: 0, data }` 内返回对应的 `DayData`。
- 账户总览调用 `GET /railway-reconciliation/prepayment?month=yyyyMM`。服务端 `accountMonth(month)` 返回实时余额、可选的累计充值总金额、按日费用和所选月份的预付款变动明细。原按日查询仍可传 `date`。余额占比为实时余额除以累计充值总金额，接入时由 `Platform.totalDepositedFen` 查询本系统充值记录。每日费用按对账日期展示预订票款、退订退款、退订手续费、改签手续费、票款净额、出票服务费和 API 实际应付费。每日余额取 §2.14 流水中同一动账日期最新的余额记录，没有记录时留空。可选的 `orderCount` 统计同一日历日期创建的 12306 订单，使用完整订单索引的 `sequenceNos` 去重。索引未就绪时返回空值。每日余额保留接口原值，文档未单独标注其单位。
- 费用页调用 `GET /railway-reconciliation/daily-fees?month=yyyyMM`，由服务端 `feeMonth(month)` 返回 `FeeMonthData`。月份按对账日期筛选，可以包含上月订单或上个账期在本月出账的记录。查询旧的按日结果时可继续传 `date`。
- `POST /railway-reconciliation/actions` 接收 `date` 和扁平的 `RailwayCommand`，以 `{ code: 0, data: { message } }` 返回实际回执。异常或处理结果不明确时返回业务错误。
- `src/api/railway/service.ts` 提供服务端业务逻辑，`supplier.ts` 使用现有 `OfficialTransport` 封装官方测试接口。部署方在服务端配置 `Platform.defaultCompanyNo`，并实现认证与公司授权、写操作权限、签名、令牌、SM4 和出口网络，并接入本地账库与消息渠道。
- 本地订单日账应提供完整订单号集合，含本地订单与供应商订单索引；单靠本地已有订单号无法发现整单缺失。票款日账由本地账务提供已完整出账的结账日期集合，再按官方 `statisticsDetailDate` 分到订单日。
- 12306 对账调用 `GET /railway-reconciliation/settlement?month=yyyyMM&kind=all&page=1&refresh=true`。服务端由 `settlementMonth(query, actor)` 处理。查询时采集并发布日快照索引，订改退同表分页，翻页使用已发布索引。整批提交逐日调用 12306 官方异常回执接口。后端 `Platform.settlementMonths` 负责索引发布、读取和按版本读日快照。按订单号汇总售票金额、退票退款、改签手续费及原票冲减，并保留票级差异，避免净额相抵后漏标。服务端以当前快照版本保存已标记的订单号，标记操作须在快照锁内执行。相同数据的快照复用版本及标记，数据更新后以新版本重新核对。只有所有自动异常都已标记时，超级管理员才能提交 12306 票级异常清单。承载服务从认证会话映射 `RailwayActor.isSuperAdmin`，分别传给 `day` 和 `command`。客户端请求体不提供该权限字段。
- 修改系统订单金额使用 `edit-settlement-order`，金额单位为整数分。后端 `snapshots.editSettlementOrder` 在同一事务中核验快照、保存本地金额、生成新版本并更新账期索引。该订单原有异常标记随修改清除。
- 核对快照按企业、业务日期、功能和数据版本持久化。只有完整采集双方数据后才标记完整。回执操作应核验当前版本、锁定同一业务日的提交、复用已受理回执。对提交超时保留待核实状态，确认官方状态之后再允许重试。
- 发票集成实现 `Platform.invoices`。手动同步和定时同步复用同一个按企业及日期幂等的采集入口。通过 `registerRailwayInvoiceSync` 注册上海时区的每日任务，扫描截至昨日的待采集账期并记录失败。实际执行时间由部署方的任务配置提供，页面显示最近及下次执行时间。

当前仓库提供管理端页面、官方适配方法、服务器业务逻辑和定时任务注册函数。实际 HTTP 路由、持久化、调度器及外部通道由承载该功能的后端接线。

### API 服务费查询

菜单“12306API 服务费查询”使用财务文档 v0.29 §2.18 的 `queryApiDailyDetail/v0.2`，按接口调用日期、可选接口分类分页。前端 `GET /railway-reconciliation/api-fees` 由承载后端接线到 `service.apiFees(query)`；参数 `startDate`、`endDate`（yyyyMMdd，含首尾不超过180天）、可选 `apiClass`（1–4）、`page`（从1开始）。返回 `ApiFeePage`：`rows`、`page`、`pageSize: 10`、`totalPages`。官方请求页码从0开始，每次只取一页。展示企业编号、请求接口路径、接口调用日期、接口分类、接口类型、有效请求次数、总请求次数。明细 v0.2 不返回统计日期、费用金额、抵扣次数或 apiId，不推算这些字段。演示模式按同一字段结构展示演示数据。

### 火车发票查询

新增 `/railway-reconciliation/train-invoices` 页面。按电子发票管理类 v0.1 §2.1–2.3 查询、开具申请及换开申请，不伪造分页和账期筛选。后端注册 `POST /railway-reconciliation/train-invoices/query` 和 `POST /railway-reconciliation/train-invoices/actions`，分别衔接 `createTrainInvoiceService(client, identity).query` / `.action`。企业和操作员身份从认证会话取得，证件号与姓名按接口约定 SM4 加密后由 identity 提供，不接受客户端冒充身份。正式接口应实施鉴权及申请幂等。申请成功只代表提交，文档要求1小时后查询开具／换开结果。页面单次申请一张，低于文档20张上限；换开原因按文档传空串。金额与税率保留原值，文档未标注金额单位，不自行换算。文件流由承载后端规范为 Base64；返回 PDF/OFD 文件流后可下载，示例数据不伪造发票文件。

火车发票查询列表现使用 `GET /railway-reconciliation/train-invoices`，搜索参数仅为 `sequenceNo`（订单号）、`issuerName`（开票人）、`subcompanyName`（子公司名称）、`travelEndDate`（yyyy-MM-dd，按天）。后端须从本地订单/开票/子公司索引筛选并返回 `TrainInvoiceListRow[]`，关联官方发票查询结果。`purchaserName`、`subcompanyNo`、`subcompanyName`、`issuerName`、`travelEndTime` 为关联信息，不宣称由 §2.3 查询接口直接返回。每行同时携带 `fileType`、`voucherType` 供文件下载及换开使用。此列表路由须由承载服务实现；演示模式提供12条可筛选记录。

账户水球的分母现为“本月可用总额（月初余额＋本月充值）”，由 `AccountMonthData.monthlyFunds` 的 `openingBalanceFen` 与 `rechargedFen` 相加得到。后端通过 `Platform.monthlyFunds(companyNo, month)` 提供所选月份的月初余额及当月充值合计（分）；缺失时展示空值，不沿用累计充值金额。演示数据已提供此结构。

### 票款汇总对账

票款页默认进入汇总对账，原订单核对位于明细对账页签。新增 GET `/railway-reconciliation/ticket-summary?month=yyyyMM` 由承载后端接线到 `service.ticketSummary(month)`。官方金额与票数来自票款总额查询接口，本地方通过 `Platform.localTicketSummary` 提供按结账日期汇总的同名字段及完整标记。双方逐项核对所有金额和票数，不使用净额相等代替完整核对。缺记录、字段缺失、重复日记录或本地尚未完整，均显示待对账，月总额留空。查看明细带入账期及返回记录的订单日期范围；明细按订单日期而汇总按结账日期，两者口径不同，不按结账日期直接过滤订单日期。
