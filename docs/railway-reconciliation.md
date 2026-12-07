# 12306 对账管理端接入

从侧栏「12306 对账管理」进入六个业务页面。未配置 `VITE_RAILWAY_API_BASE` 或使用 `npm run mock` 时，账户总览默认加载本月演示数据，费用页默认加载本月演示数据，其他页面默认加载昨日演示数据，报账提醒返回演示回执。演示数据仅保存在当前运行实例，日期为奇数日时日对账一致，偶数日有差异。正常环境通过现有登录请求通道调用业务后端。构建时设置 `VITE_RAILWAY_API_BASE` 指向企业后端的接口前缀，如 `/internal-api`，并由部署网关转发到实际服务。

## 页面与接口

| 页面           | 日期口径   | 能力                                                          | 资料                                                   |
| -------------- | ---------- | ------------------------------------------------------------- | ------------------------------------------------------ |
| 账户总览       | 账期       | 实时余额、累计充值、每日票款及服务费、每日余额、报账付款提醒  | 财务 §2.4、§2.7、§2.14–2.15、§2.20，报账提醒走内部系统 |
| 12306 对账     | 账期       | 按订票、改签、退票核对金额并分页，超管按账期提交已标记异常    | 财务 §2.1–2.5                                          |
| 票款与调用费用 | 账期       | 服务费日总额、账期总额、API 调用服务费、逐票明细及 API 日统计 | 财务 §2.6–2.8、§2.20、§2.22                            |
| 火车流量费核对 | 调用日期   | 按接口类型和结算方统计有效请求次数、占比及分摊费用            | 财务 §2.18、§2.20                                      |
| 火车发票查询   | 行程结束日 | 查询发票、申请开具或换开                                     | 电子发票管理类 §2.1–2.3                               |
| 12306 服务费对账 | 订单日   | 汇总核对出票服务费总额和收费次数，逐票核对及提交异常             | 财务 §2.6、§2.7、§2.9                                  |

电子发票管理类 v0.1 的申请、换开、查询以电子客票号和票务凭证类型为条件。服务费发票需要对接实际开票及日采集渠道。员工和成本中心资料可用于企业内映射，结算归属以本地银行／子公司主数据为准。报账提醒使用内部消息通道，财务 §2.10 是服务费已转账通知。

## 业务后端契约

- 12306 订单管理调用 `GET /railway-reconciliation/order-management?month=yyyyMM`，由承载后端调用 `orderManagement(month)` 并在项目响应包络中返回 `ManagedOrderTicket[]`。按结账日期采集财务 §2.1–2.3，按订单日期和订单号从 `Platform.localDay("settlement", filter)` 获取归属。票款保留官方整数分，页面按元展示。页面默认筛选未匹配到归属的订单，并在当前账期结果内分页。
- 修改归属方调用 `POST /railway-reconciliation/order-management`，请求体为 `{ month, orderDate, sequenceNo, owner }`，其中 `owner` 为 `group` 或 `bank`。承载后端通过已认证的写入路由调用 `updateOrderOwner(edit)` 并返回项目响应包络。该服务按上海时区限制为上个月账期。部署方实现 `Platform.updateOrderOwner`，校验订单属于当前企业和所选账期，并按订单日期和订单号将归属写入本地归属数据源。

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

### 服务费汇总与明细对账

- 汇总调用 `GET /railway-reconciliation/service-fee-summary?month=yyyyMM`，由承载后端接线到 `service.serviceFeeSummary(month)`。12306 数据取财务 v0.29 §2.7 的 `queryServiceFeeDayTotal/v0.1`，传 `queryType=1` 按订单日期查询出票服务费。集团、银行从本地收费记录各自汇总，合计与官方 `serviceFeeTotal`（分）及 `serviceNumTotal` 逐项核对。缺少或重复的日总额、缺少归属或未完整出账显示待对账。
- 明细沿用 `GET /railway-reconciliation/service-fees?date=yyyyMMdd`，接入 §2.6 的 `queryServiceFeeDetail/v0.1`（`queryType=1`），按订单号和票号逐笔核对。承载后端通过 `Platform.localDay("service-fees", filter)` 提供本地收费记录和 `settlementOwners`，覆盖本地及 12306 明细涉及的订单，并在快照中保存归属。银行仅供查看。集团按订单标记，调用 §2.9 按订单日提交集团异常票号及异常类型。

两张表按接口字段展示，表格金额使用分，账期金额卡片使用元。汇总的服务类型明细、单价及官方结算状态来自 §2.7，按订单日期合并展示。明细展示逐票服务费、车次、车厢号、席位和席别码等 §2.6 字段。官方结算状态和系统核对状态分别展示，乘车人信息以加密标识呈现。

当前仓库提供管理端页面、官方适配方法、服务器业务逻辑和定时任务注册函数。实际 HTTP 路由、持久化、调度器及外部通道由承载该功能的后端接线。

### API 服务费查询

菜单“12306API 服务费查询”的表格使用财务文档 v0.29 §2.20 的 `queryApiDailySummary/v0.2`。前端 `GET /railway-reconciliation/api-fees` 由承载后端接线到 `service.apiFees(query)`，参数为 `startDate`、`endDate`（yyyyMMdd，含首尾不超过180天）、可选 `apiClass`（1–4）和从1开始的 `page`。表格展示日统计的接口分类、统计日期、明细日期、有效请求次数、总请求次数、单价（分/次）、当日抵扣次数、实际应付服务费（分）及流量调用次数。

费用汇总卡片另使用 §2.18 的调用明细，按企业编号、明细日期和接口分类关联日统计单价，按有效请求次数 × 单价计算抵扣前金额。承载后端使用 `Platform.localApiUsage` 的可选 `owner`（`group` 或 `bank`），按调用日、接口分类、接口类型和接口路径匹配调用明细。返回 `ApiFeePage`，包含日统计分页、集团及银行金额 `amountsByOwner`、查询范围总额 `totalAmountFen`，以及接口类型汇总 `amountsByType`。卡片显示集团、银行和总额，以元为单位。已匹配但缺归属和只有官方明细的调用计入待归属金额。缺少本地归属数据源或本地次数超出官方明细时，集团和银行显示待核对，总额仍按官方数据计算。演示模式沿用同一金额口径。

卡片内的分类明细使用 `amountsByClass`，逐个接口分类展示集团、银行、待归属金额和小计。表尾合计行显示查询范围的各归属金额和总额。某分类归属数据异常时，该分类的归属金额显示待核对，其他分类仍可展示。

### 火车流量费核对

“火车流量费核对”使用 `GET /railway-reconciliation/traffic-fees?startDate=yyyyMMdd&endDate=yyyyMMdd`，由承载后端接线到 `service.trafficFees(query)`，返回 `TrafficFeeRow[]`。调用日期范围含首尾最多 180 天。承载后端提供 `Platform.localApiUsage(companyNo, query)`，按调用日、接口分类、接口类型、官方接口路径和子公司汇总成功调用记录，使用认证企业下的子公司编号与名称。页面按月选择账期，可进一步筛选月内调用日期。结算方使用项目统一选项，按结算方名称筛选，保留同类型全量有效请求作为分母。

使用财务 §2.18 的 `requestSuccess` 作为有效请求次数，以 §2.20 同一调用日、同一接口分类的 `realServiceFee`（抵扣后，单位为分）为分摊基数。日统计和明细次数一致时按有效请求次数占比分摊到接口类型及子公司，基数四舍五入到整数分，累计取整使各行之和等于基数。缺少日统计或日统计次数与明细不一致时，受影响行的费用显示待核对。官方明细无法关联到子公司的有效请求记为“未归属”，参与占比与分摊。本地归属次数超出官方接口明细时返回核对错误。

要启用修改，承载后端实现 `Platform.editLocalApiUsage(filter, settlementParty, update)`。平台可提供稳定的记录 `id` 和 `revision`；旧记录可按调用日、接口分类、接口类型、接口路径及子公司编号定位，同维度多条记录须提供各自的稳定标识。查询返回 `editableRecords`，页面通过现有 `POST /railway-reconciliation/actions` 提交 `edit-traffic-fee`，携带 `date`、`id`、`revision`、目标 `settlementParty` 及 `requestSuccess`。

未归属的结算方和公司编号显示为空，允许为全部或部分剩余次数手动分配结算方，此时请求带 `fromUnassigned: true`。承载后端在认证企业和调用日范围内锁定本地记录、解析邮政结算方主数据，由回调校验最新归属记录及剩余次数，并在同一事务内保存更新或新归属记录及版本。新增归属记录应分配唯一标识；调减的次数返回未归属。演示修改保存在当前运行实例。

### 火车发票查询

新增 `/railway-reconciliation/train-invoices` 页面。按电子发票管理类 v0.1 §2.1–2.3 查询、开具申请及换开申请，不伪造分页和账期筛选。后端注册 `POST /railway-reconciliation/train-invoices/query` 和 `POST /railway-reconciliation/train-invoices/actions`，分别衔接 `createTrainInvoiceService(client, identity).query` / `.action`。企业和操作员身份从认证会话取得，证件号与姓名按接口约定 SM4 加密后由 identity 提供，不接受客户端冒充身份。正式接口应实施鉴权及申请幂等。申请成功只代表提交，文档要求1小时后查询开具／换开结果。页面单次申请一张，低于文档20张上限；换开原因按文档传空串。金额与税率保留原值，文档未标注金额单位，不自行换算。文件流由承载后端规范为 Base64；返回 PDF/OFD 文件流后可下载，示例数据不伪造发票文件。

火车发票查询列表现使用 `GET /railway-reconciliation/train-invoices`，搜索参数仅为 `sequenceNo`（订单号）、`issuerName`（开票人）、`subcompanyName`（子公司名称）、`travelEndDate`（yyyy-MM-dd，按天）。后端须从本地订单/开票/子公司索引筛选并返回 `TrainInvoiceListRow[]`，关联官方发票查询结果。`purchaserName`、`subcompanyNo`、`subcompanyName`、`issuerName`、`travelEndTime` 为关联信息，不宣称由 §2.3 查询接口直接返回。每行同时携带 `fileType`、`voucherType` 供文件下载及换开使用。此列表路由须由承载服务实现；演示模式提供12条可筛选记录。

账户水球的分母现为“本月可用总额（月初余额＋本月充值）”，由 `AccountMonthData.monthlyFunds` 的 `openingBalanceFen` 与 `rechargedFen` 相加得到。后端通过 `Platform.monthlyFunds(companyNo, month)` 提供所选月份的月初余额及当月充值合计（分）；缺失时展示空值，不沿用累计充值金额。演示数据已提供此结构。

### 票款汇总对账

票款页默认进入汇总对账，原订单核对位于明细对账页签。GET `/railway-reconciliation/ticket-summary?month=yyyyMM` 由承载后端接线到 `service.ticketSummary(month)`。12306 总额与票数来自票款总额查询接口。`officialGroup`（集团 12306）和 `officialBank`（银行 12306）按结账日期汇总 12306 订改退明细，以订单日期和订单号匹配归属。承载后端通过 `Platform.localTicketSummary` 为每个结账日期提供 `group`（集团）、`bank`（银行）和 `complete`。集团及银行按互不重叠的归属分别汇总同名字段，确认为零的字段填 0。

每个结账日按集团、银行、12306 展示三行。集团与银行逐项相加后与 12306 核对金额和票数，差异标在对应的 12306 值。缺记录、字段缺失、重复日记录或本地尚未完整，均显示待对账，月总额留空。查看明细带入账期及返回记录的订单日期范围；明细按订单日期而汇总按结账日期，两者口径不同，不按结账日期直接过滤订单日期。

集团和银行行各有查看明细入口，分别传递 `owner=group` 或 `owner=bank` 给 `GET /railway-reconciliation/settlement`。票款和服务费的 12306 汇总行也可查看明细，归属方默认为全部。承载后端在 `Platform.localDay("settlement", filter)` 返回 `settlementOwners`，按订单号映射 `group` 或 `bank`，覆盖双方记录（包括只有 12306 明细的订单）。发布日快照时应持久化归属，归属变化应更新版本。缺少归属的历史快照需重新采集。

明细返回每条订单的 `owner`。从核对异常的汇总行进入时，默认筛选异常明细。银行订单和归属缺失的订单仅可查看；集团订单沿用异常修改和标记流程。汇总表格区域右上角显示整个账期集团异常的标记进度和提交按钮。上传异常时仅包含集团订单，归属或日账不完整时暂停提交。
