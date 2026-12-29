# M5 计价配置、数据看板、补偿券与骑士违规处罚 · 实施规格

依据：PRD §3.4 / §3.6 / §5.10 / §5.11 / §6；系统设计 §5.2 / §8.5 / §14。
前置：M4 已完成（评价、退款、申诉仲裁、客服工作台、操作日志）。

## 1. 范围

| 纳入 | 说明 |
| --- | --- |
| 计价参数版本化 | 管理员新增生效版本，历史版本只读；抢单半径、服务半径、最低评分接入运行时规则 |
| 数据看板 | 当日指标卡、订单状态分布、骑士评分分布、近 7 日趋势、管理员待办 |
| 补偿券 | 客服/管理员发放、用户查询、下单抵扣、取消/退款返还、过期任务、工单裁定发放 |
| 骑士违规 | 取消与用户取件前取消自动记录、管理员警告/封禁/解封、客服可见历史违规 |

不纳入（后续阶段）：账号管理、操作日志查询页、站内消息中心、部分退款、多城市切换、活动优惠券与满减。

## 2. 数据模型

新增 2 张表、修改 2 张表；迁移编号 18–21，统一 `.cjs`。

### 2.1 compensations 补偿券

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK | — |
| coupon_no | VARCHAR(32) | `CP` + 时间戳 + 6 位随机，唯一 |
| user_id | BIGINT UNSIGNED | 领取人 |
| amount_cents | INT | 券面金额 |
| source_ticket_id | BIGINT UNSIGNED NULL | 来源工单 |
| order_id | BIGINT UNSIGNED NULL | 发放时关联订单，可为空 |
| issued_by | BIGINT UNSIGNED NULL | 发放账号 id；系统发放为空 |
| issued_role | VARCHAR(16) | cs / admin / system |
| remark | VARCHAR(200) NULL | 发放原因 |
| status | VARCHAR(16) | unused / used / expired |
| expire_at | DATETIME | 过期时间，发放后 30 天 |
| used_at | DATETIME NULL | 使用时间 |
| used_order_id | BIGINT UNSIGNED NULL | 抵扣订单 |
| created_at / updated_at | DATETIME | — |

索引：`uk_coupon_no(coupon_no)`、`idx_comp_user(user_id, status, expire_at)`、`idx_comp_ticket(source_ticket_id)`、`idx_comp_order(order_id)`。

状态流转：`unused → used`（下单抵扣）、`unused → expired`（定时任务或读取时判定）、`used → unused`（订单取消/退款且券未过期）、`used → expired`（退款时券已过期）。

### 2.2 rider_violations 骑士违规记录

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK | — |
| rider_id | BIGINT UNSIGNED | 骑士 |
| order_id | BIGINT UNSIGNED NULL | 关联订单，人工处罚可为空 |
| type | VARCHAR(24) | rider_cancel / user_cancel / manual |
| source | VARCHAR(16) | system / cs / admin |
| action | VARCHAR(16) | record / warning / ban / unban |
| description | VARCHAR(200) | 违规或处罚说明 |
| days | INT NULL | 封禁天数 |
| expire_at | DATETIME NULL | 处罚到期时间 |
| operator_id | BIGINT UNSIGNED NULL | 操作账号 id |
| created_at / updated_at | DATETIME | — |

索引：`idx_violation_rider(rider_id, created_at)`、`idx_violation_order(order_id)`。

### 2.3 orders 增列

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| coupon_id | BIGINT UNSIGNED NULL | 使用的补偿券 |
| discount_cents | INT NOT NULL DEFAULT 0 | 优惠金额 |

`pricingSnapshot` 增加 `grossTotalCents`、`discountCents`、`payableCents`、`couponId`、`couponNo`。`orders.total_cents` 语义保持「用户实付」，即抵扣后的应付金额。

### 2.4 pricing_configs 增列

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| version_no | INT NOT NULL DEFAULT 1 | 版本号，同城自增 |
| change_reason | VARCHAR(200) NULL | 变更原因 |
| created_by | BIGINT UNSIGNED NULL | 创建管理员 |

## 3. 计价参数版本化

### 3.1 规则

1. 配置只新增、不原地修改；新版本在同事务内将同城旧版本 `is_active = 0`，插入新行 `is_active = 1`、`version_no = max(version_no) + 1`。
2. 历史订单读取 `pricingSnapshot`，不受新版本影响。
3. 新版本立即影响新报价、新订单的 `grab_radius_m`、服务半径与骑士最低评分门槛。
4. 与当前生效版本完全一致时拒绝保存（40057）。
5. 所有字段做服务端校验，任一不合法返回 40056 并指出字段。
6. 保存成功写入 `workbench_logs`：`action = pricing_update`，`detail = { versionNo, changeReason, changes }`。

### 3.2 运行时规则

`server/src/modules/pricing/pricing.service.ts` 新增：

```ts
export interface RuntimeRules {
  serviceRadiusM: number;
  grabRadiusM: number;
  minRating: number;
}

export async function getRuntimeRules(): Promise<RuntimeRules>;
export function clearRuntimeRulesCache(): void;
```

- 读取当前生效配置，进程内缓存 60 秒；查询失败时回退 `DISPATCH` 常量。
- `applyPaymentSuccess` 使用 `getRuntimeRules().grabRadiusM` 作为新订单 `grabRadiusM`。
- `computeQualification(rider, rules?: { minRating: number })` 支持传入最低评分；`getProfile`、`listPool`、`grabOrder` 先取运行时规则再计算资格。
- `maxActiveOrders`、扩圈步长等履约常量仍由 `config/dispatch.ts` 管理，不进入计价表。

## 4. 补偿券

### 4.1 发放

| 角色 | 单次上限 | 单日累计上限 | 说明 |
| --- | --- | --- | --- |
| 客服 | 1000 分 | 5000 分 | 按发放账号统计自然日 |
| 管理员 | 10000 分 | 不限制 | 不受客服限额约束 |

- 面额必须为整数分且 ≥ 100 分。
- 有效期固定 30 天，从发放时间起算。
- 发放对象通过 `userId`、`orderId`、`ticketId` 任一解析；三者同时为空返回 40058。
- 客服超额返回 40062 / 40063，不自动转审批。
- 发放成功写 `workbench_logs`：`action = issue_coupon`，`targetType = user`，`detail = { couponNo, amountCents, remark }`。

### 4.2 抵扣

1. 下单、报价接口新增可选 `couponId`。
2. 券必须属于当前用户、`status = unused`、`expire_at > now`，否则 40058 / 40059 / 40060。
3. 抵扣金额 = `min(券面金额, 计价总价)`，应付金额 = 计价总价 − 抵扣金额，最低 0。
4. 一单一券；`discount_cents` 与 `coupon_id` 写入订单，`pricingSnapshot` 记录原价与抵扣。
5. 创建订单事务内条件更新券：`WHERE id=? AND user_id=? AND status='unused'`，影响 0 行返回 40905。
6. 报价接口只计算不占用券；并发下单由条件更新兜底。

### 4.3 资金口径

- 平台服务费与骑士收入仍按计价原价（`pricing.totalCents`）计算，补偿券成本由平台承担。
- `orders.total_cents` 为实付金额，支付单与退款单金额均取实付金额。
- 订单 DTO 同时返回 `grossTotalCents`、`discountCents`、`totalCents`（实付）、`coupon` 摘要，前端逐项展示。

### 4.4 返还

订单取消或退款时，若订单使用了补偿券：

- 券未过期：恢复 `status = unused`，清空 `used_at`、`used_order_id`；
- 券已过期：置 `status = expired`。

在取消/退款同一事务内执行；未支付取消、支付超时关闭、客服强制取消、全额退款均适用。

### 4.5 过期任务

每日 `00:05` 执行：`status = unused AND expire_at < now` → `expired`。用户查询时对未使用且已过期的券即时按过期展示。

## 5. 骑士违规处罚

### 5.1 自动记录

| 场景 | type | action | 说明 |
| --- | --- | --- | --- |
| 骑士主动取消已接单订单 | rider_cancel | record | 原有「当日 3 次封禁至次日 0 点」逻辑保留 |
| 用户取消已接单未取件订单 | user_cancel | record | 退款成功后为订单骑士记录一次违规 |

自动记录与业务动作在同一事务内写入，`source = system`，`description` 为中文原因。

### 5.2 人工处罚

| action | 参数 | 效果 |
| --- | --- | --- |
| warning | reason 5–200 字 | 仅记录违规，不限制接单 |
| ban | reason + days（1–30） | `riders.banned_until = max(现有值, now + days)`，记录 `expire_at` |
| unban | reason | 仅在封禁中可解封，`banned_until = null` |

- 处罚原因或期限不合法返回 40065；骑士不存在返回 40066；解封时未封禁返回 40906。
- 写 `workbench_logs`：`action = rider_penalty`，`targetType = rider`，`detail = { action, reason, days }`。
- 接单资格继续统一使用 `riders.banned_until`，不新增独立限制字段。

### 5.3 展示

- 管理员骑士详情展示认证历史、违规记录（最近 20 条）、收益汇总。
- 客服订单详情骑士卡片展示 `violationCount`、`bannedUntil`、最近 3 条违规。

## 6. 数据看板

`GET /api/admin/dashboard?date=YYYY-MM-DD`，默认当日；日期格式非法返回 40067。

### 6.1 指标

| 字段 | 口径 |
| --- | --- |
| orderCount | 当日创建订单数 |
| paidOrderCount | 当日支付成功的订单数（按支付单去重） |
| gmvCents | 当日支付成功金额合计 |
| refundCents | 当日退款成功金额合计 |
| netCents | gmvCents − refundCents |
| cancelRate | 当日创建订单中 CANCELLED + REFUNDED 占比，百分比保留一位小数 |
| avgAcceptSeconds | 当日接单订单平均 `acceptedAt − poolAt` 秒数 |
| avgDeliverSeconds | 当日完成订单平均 `completedAt − pickedAt` 秒数 |
| onlineRiderCount | 认证通过 + 接单开关开启 + 未封禁 + 30 分钟内上报位置 |
| activeRiderCount | 认证通过骑士总数 |
| avgRating | 认证通过骑士平均评分，保留一位小数 |

### 6.2 图表数据

- `statusDistribution`：当日订单按状态计数，数组 `{ status, count }`。
- `ratingDistribution`：认证通过且有评价的骑士按四舍五入评分分桶，固定返回 1–5 五档。
- `trend`：截至查询日的近 7 天，每天 `{ date, orderCount, gmvCents }`。

### 6.3 待办

```json
{
  "pendingCerts": 2,
  "appealPending": 1,
  "escalated": 0,
  "timeoutAccept": 1,
  "timeoutDeliver": 0,
  "riderCancelToday": 2,
  "badReviews": 1
}
```

`pendingCerts` 为 `rider_certifications.status = pending` 数量，其余沿用 M4 客服待办口径。

## 7. 后端接口

所有响应沿用 `{ code, message, data }`；`code = 0` 成功。

### 7.1 用户端

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/compensations?status=unused\|used\|expired` | 本人补偿券列表与数量汇总 |
| POST | `/api/orders/quote` | 新增可选 `couponId`，返回 `discountCents`、`payableCents` |
| POST | `/api/orders` | 新增可选 `couponId`，实付金额为抵扣后金额 |
| GET | `/api/orders/:id` | 增加 `grossTotalCents`、`discountCents`、`coupon` |

### 7.2 客服工作台（cs / admin）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/cs/compensations` | `{ userId?, orderId?, ticketId?, amountCents, remark }` 发放补偿券 |
| GET | `/api/cs/orders/:id` | 增加用户补偿券摘要、骑士违规摘要 |
| POST | `/api/cs/tickets/:id/resolve` | `result` 增加 `compensation`，需 `amountCents` |

### 7.3 管理员（admin）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/admin/pricing-configs` | 最近 20 个版本，含当前生效版本标记 |
| POST | `/api/admin/pricing-configs` | 新增并生效计价版本 |
| GET | `/api/admin/dashboard` | 数据看板 |
| GET | `/api/admin/riders` | 骑士列表：keyword、status（all/approved/pending/banned）、page、pageSize |
| GET | `/api/admin/riders/:id` | 骑士详情：资料、认证、违规、收益汇总 |
| POST | `/api/admin/riders/:id/penalties` | 警告 / 封禁 / 解封 |

新增计价版本请求体（全部必填，`cityCode` 默认 `440300`）：

```json
{
  "cityCode": "440300",
  "basePriceCents": 600,
  "baseDistanceM": 3000,
  "perKmCents": 160,
  "roadFactor": 1.3,
  "weightRules": [
    { "maxKg": 5, "feeCents": 0 },
    { "maxKg": 10, "feeCents": 200 },
    { "overKg": 10, "stepKg": 5, "stepFeeCents": 300 }
  ],
  "nightFeeCents": 300,
  "nightStart": "22:00",
  "nightEnd": "06:00",
  "maxAmountCents": 10000,
  "serviceRadiusM": 10000,
  "grabRadiusM": 3000,
  "platformFeeRate": 0.1,
  "minRating": 4.0,
  "changeReason": "夜间运力紧张，基础价上调 1 元"
}
```

字段校验：

| 字段 | 范围 |
| --- | --- |
| basePriceCents | 100–10000 |
| baseDistanceM | 1000–10000 |
| perKmCents | 50–2000 |
| roadFactor | 1.0–3.0，两位小数 |
| weightRules | 必须包含 ≤5、≤10 与超重三档，金额 0–10000 |
| nightFeeCents | 0–5000 |
| nightStart / nightEnd | `HH:mm`，两者不相同 |
| maxAmountCents | 1000–100000 |
| serviceRadiusM | 1000–50000 |
| grabRadiusM | 500–serviceRadiusM |
| platformFeeRate | 0–0.5，三位小数 |
| minRating | 1.0–5.0，一位小数 |
| changeReason | 10–200 字 |

## 8. 业务规则汇总

1. 计价版本不可删除、不可原地更新；只能新增生效或保持历史。
2. 补偿券不可转让、不可提现、不可叠加；一单最多一张。
3. 补偿券抵扣不改变平台服务费与骑士收入的计算基数。
4. 退款金额为订单实付金额；券按 §4.4 返还。
5. 工单裁定补偿券时订单不退款，恢复仲裁前状态，冻结收益恢复为 settled。
6. 违规记录只增不改；解封通过新增 `unban` 记录并清空 `banned_until`。
7. 所有管理员高危动作（改计价、处罚）必须填写原因并写 `workbench_logs`。

## 9. 错误码

| code | HTTP | 场景 |
| --- | --- | --- |
| 40056 | 400 | 计价参数不合法 |
| 40057 | 400 | 计价配置未发生变化 |
| 40058 | 400 | 补偿券不存在或不属于当前用户 |
| 40059 | 400 | 补偿券已使用 |
| 40060 | 400 | 补偿券已过期 |
| 40061 | 400 | 该订单已使用补偿券 |
| 40062 | 400 | 补偿券发放金额超出上限 |
| 40063 | 400 | 当日补偿券发放额度已用完 |
| 40064 | 400 | 当前工单不支持该裁定结果 |
| 40065 | 400 | 处罚原因与期限不合法 |
| 40066 | 400 | 骑士不存在或未通过认证 |
| 40067 | 400 | 看板日期格式不合法 |
| 40905 | 409 | 补偿券已被使用，请刷新重试 |
| 40906 | 409 | 骑士处罚状态已变化，请刷新 |

## 10. 定时任务

新增 `server/src/jobs/opsJobs.ts`，在 `server.ts` 注册：

- `5 0 * * *`：补偿券过期（`unused` 且 `expire_at < now` → `expired`）。
- 日志输出过期数量。

## 11. 小程序端

### 11.1 用户端

- 新增 `packages/user/pages/coupons/index.vue`：可用 / 已使用 / 已过期三个 tab，展示面额、来源、有效期；「我的」页增加「我的补偿券」入口。
- `packages/user/pages/order/create.vue`：费用明细增加补偿券选择与优惠行；切换券后应付金额即时重算；无可用券时展示空态。
- `packages/user/pages/order/detail.vue`：展示原价、优惠、实付与券号；取消/退款提示包含券返还说明。
- `api/coupon.ts` 新增；`api/order.ts` 扩展字段。

### 11.2 客服工作台

- `packages/cs/pages/order/detail.vue`：新增「发放补偿券」入口（金额 + 原因，展示客服限额提示）；骑士卡片展示违规次数、封禁状态与最近违规。
- `packages/cs/pages/ticket/detail.vue`：裁定选项增加「发放补偿券」，需填写金额与说明。
- `api/cs.ts` 扩展发放接口与详情字段。

### 11.3 管理工作台

- `packages/admin/pages/index/index.vue`：增加「数据看板」「计价配置」「骑士管理」入口，展示待审认证与申诉待办数量；移除「后续能力」占位文案。
- 新增 `packages/admin/pages/dashboard/index.vue`：日期切换、指标卡、状态分布、评分分布、近 7 日趋势条。
- 新增 `packages/admin/pages/pricing/index.vue`：当前版本分组折叠展示；新建版本表单（重量三档、夜间时段）；保存前二次确认并必填变更原因；历史版本列表。
- 新增 `packages/admin/pages/riders/list.vue`、`packages/admin/pages/riders/detail.vue`：骑士检索、资料、认证、违规记录、警告/封禁/解封表单。
- `pages.json` 注册 4 个新页面；`api/admin.ts` 扩展类型与接口。

## 12. 迁移与验证

迁移：

| 编号 | 文件 | 内容 |
| --- | --- | --- |
| 18 | `20261110000018-create-compensations.cjs` | compensations 表与索引 |
| 19 | `20261110000019-alter-orders-for-compensation.cjs` | orders 增列 coupon_id、discount_cents |
| 20 | `20261110000020-create-rider-violations.cjs` | rider_violations 表与索引 |
| 21 | `20261110000021-alter-pricing-configs-for-versioning.cjs` | pricing_configs 增列 version_no、change_reason、created_by；历史行 version_no 置 1 |

验证清单（`server/scripts/m5-e2e.ts`，验证后删除）：

1. 迁移成功，表、列、索引存在。
2. 计价：非法参数 40056；与当前版本相同 40057；新增版本成功且旧版本失效；新订单使用新价格；历史订单快照不变；修改 `minRating` 后骑士资格提示变化。
3. 补偿券：客服单次超 1000 分 40062；当日累计超 5000 分 40063；发放成功可在用户列表查询；报价与下单抵扣正确；重复使用 40059/40905；未支付取消返还；支付后取消退款返还；过期券 40060。
4. 工单裁定补偿券：订单恢复原状态、收益 settled、生成券、工单 resolved。
5. 违规：骑士取消生成记录；用户取消已接单生成骑士记录；管理员警告、封禁 3 天、接单资格被拦截、解封；客服订单详情可见违规摘要。
6. 看板：当日订单量、成交额、取消率、平均时长、在线骑士数、评分分布与 7 日趋势字段齐全；非法日期 40067；用户 token 访问 403。
7. 过期任务：构造过期券，执行任务后为 expired。
8. `server npm run build`、`client npm run type-check`、`npm run build:mp-weixin` 全部通过。

## 13. 风险与取舍

- **券成本承担**：补偿券由平台承担，骑士收入与平台服务费仍按原价计算，导致 `total_cents` 小于 `platformFeeCents + riderIncomeCents`，属预期口径。
- **配置缓存**：运行时规则缓存 60 秒，新版本最多 1 分钟后影响抢单半径与最低评分；新订单报价直接读库，不受缓存影响。
- **违规不自动累计封禁**：除原有「当日取消 3 次」外，不新增自动封禁阈值，避免与人工处罚叠加产生不可解释状态。
- **看板实时性**：按请求即时聚合，不建汇总表；课程项目数据量下可接受。
- **操作日志页面**：本期只写日志不提供查询页，沿用 `workbench_logs` 供后续账号管理阶段使用。
