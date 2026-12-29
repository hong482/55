# M4 评价、退款、客服工作台与申诉仲裁 · 实施规格

依据：PRD §3.6 / §5.8 / §5.9 / §5.10 / §6；系统设计 §5.2 / §8.2 / §8.5 / §9.1 / §9.3 / §9.5。
前置：M3 已完成（配送闭环、骑士收益入账、24h 自动确认）。

## 1. 范围

| 纳入 | 说明 |
| --- | --- |
| 评价 | 用户对骑士评分与标签、7 天时限、评分聚合、差评进客服待办 |
| 退款 | 退款单、模拟渠道即时退款、用户取消已支付订单、客服发起退款 |
| 申诉仲裁 | 用户申诉、客服介入、裁定全额退款或驳回、订单冻结结算 |
| 客服工作台 | 待办聚合、订单检索与全量详情、强制取消、退款、工单/申诉处理 |
| 审计 | 客服/管理员关键动作写入 `workbench_logs` |

不纳入（后续阶段）：补偿券与优惠券抵扣、部分退款、骑士违规计数与处罚、站内消息中心、管理员看板。

## 2. 数据模型

新增 4 张表、修改 1 张表；迁移编号 13–17，统一 `.cjs`。

### 2.1 refunds 退款单

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK | — |
| refund_no | VARCHAR(32) | `RF` + 时间戳 + 6 位随机，唯一 |
| order_id | BIGINT UNSIGNED | 唯一（M4 仅支持整单全额退款，一单最多一笔） |
| payment_id | BIGINT UNSIGNED NULL | 已支付订单对应的支付单 |
| user_id | BIGINT UNSIGNED | 订单所属用户 |
| amount_cents | INT | 退款金额，取自订单总额 |
| reason | VARCHAR(200) | 退款原因 |
| responsibility | VARCHAR(16) NULL | user / rider / platform / system |
| status | VARCHAR(16) | success（模拟渠道即时成功） |
| operator_type | VARCHAR(16) | user / cs / admin / system |
| operator_id | BIGINT UNSIGNED NULL | 操作人 |
| refunded_at | DATETIME | 退款完成时间 |
| created_at / updated_at | DATETIME | — |

索引：`uk_refund_no`、`uk_refund_order(order_id)`、`idx_refund_created(created_at)`。

### 2.2 reviews 评价

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK | — |
| order_id | BIGINT UNSIGNED | 唯一，一单一评 |
| user_id / rider_id | BIGINT UNSIGNED | 评价人与被评骑士 |
| rating | TINYINT | 1–5 |
| tags | JSON | 标签数组，可为空 |
| content | VARCHAR(50) NULL | 文字评价 |
| created_at / updated_at | DATETIME | — |

索引：`uk_review_order(order_id)`、`idx_review_rider(rider_id, created_at)`。

标签白名单：`on_time` 准时、`attitude` 态度好、`packaging` 包装完好、`communication` 沟通顺畅、`slow` 配送慢、`bad_attitude` 态度差。

### 2.3 tickets 工单与申诉

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK | — |
| ticket_no | VARCHAR(32) | `T` + 时间戳 + 6 位随机，唯一 |
| order_id | BIGINT UNSIGNED | 关联订单 |
| user_id | BIGINT UNSIGNED | 下单用户 |
| rider_id | BIGINT UNSIGNED NULL | 关联骑士 |
| type | VARCHAR(16) | appeal / complaint |
| source | VARCHAR(16) | user / cs / system |
| description | TEXT | 申诉说明；差评待办为系统生成摘要 |
| images | JSON | 最多 3 张，可为空数组 |
| status | VARCHAR(16) | open / processing / resolved / escalated |
| assignee_id | BIGINT UNSIGNED NULL | 处理客服账号 id |
| result | VARCHAR(16) NULL | refund / reject |
| result_remark | VARCHAR(200) NULL | 裁定说明 |
| prev_order_status | VARCHAR(24) NULL | 进入仲裁前的订单状态，驳回时恢复 |
| first_response_at | DATETIME NULL | 首次响应时间 |
| closed_at | DATETIME NULL | 关闭时间 |
| created_at / updated_at | DATETIME | — |

索引：`idx_ticket_status(status, created_at)`、`idx_ticket_order(order_id)`。

### 2.4 workbench_logs 操作日志

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK | — |
| account_id | BIGINT UNSIGNED | 工作台账号 id |
| role | VARCHAR(16) | cs / admin |
| action | VARCHAR(48) | force_cancel / refund / arbitrate / resolve_ticket |
| target_type | VARCHAR(24) | order / ticket |
| target_id | BIGINT UNSIGNED | 对象 id |
| detail | JSON | 原因、责任方、结果等 |
| created_at / updated_at | DATETIME | — |

索引：`idx_log_account(account_id, created_at)`、`idx_log_target(target_type, target_id)`。

### 2.5 rider_incomes 增列

新增 `status VARCHAR(16) NOT NULL DEFAULT 'settled'`：settled / frozen / revoked。
- 已完成订单发起申诉 → frozen；
- 申诉驳回 → settled；
- 申诉裁定退款 → revoked；
- 非已完成订单进入仲裁不涉及收益。

## 3. 订单状态扩展

`OrderStatus` 增加 `REFUNDING`、`REFUNDED`、`REFUND_FAILED`、`ARBITRATING`，终态为 `COMPLETED`、`CANCELLED`、`REFUNDED`。

允许的流转（M4 新增部分）：

| 当前 | 目标 | 操作者 | 说明 |
| --- | --- | --- | --- |
| PENDING_ACCEPT | REFUNDING → REFUNDED | user | 用户取消，全额退款 |
| ACCEPTED | REFUNDING → REFUNDED | user / cs | 取件前取消，全额退款 |
| PICKED_UP / DELIVERED / COMPLETED | ARBITRATING | user / cs | 发起申诉或客服介入 |
| ARBITRATING | 原状态 | cs | 驳回申诉 |
| ARBITRATING | REFUNDING → REFUNDED | cs | 裁定全额退款 |
| PENDING_ACCEPT / ACCEPTED / PICKED_UP / DELIVERED | CANCELLED | cs | 未支付或无需退款时强制取消 |
| 任意已支付状态 | REFUNDING → REFUNDED | cs | 客服发起退款 |

状态变更统一条件更新 `WHERE id=? AND status=? AND version=?` 并写 `order_status_logs`；影响行数为 0 抛 40904。

## 4. 后端接口

所有响应沿用 `{ code, message, data }`；`code=0` 成功。

### 4.1 用户端

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/orders/:id/cancel` | 扩展：PENDING_ACCEPT / ACCEPTED 走全额退款；PENDING_PAYMENT 保持原逻辑 |
| POST | `/api/orders/:id/appeal` | 发起申诉 `{ type, description, images[] }` |
| GET | `/api/orders/:id` | 详情增加 `refund`、`review`、`appeal`、`canReview`、`canAppeal` |
| POST | `/api/reviews` | 评价骑士 `{ orderId, rating, tags[], content? }` |
| GET | `/api/reviews?orderId=` | 查询本人订单评价 |

申诉类型：`not_received` 未收到、`damaged` 物品损坏、`mismatch` 物品不符、`attitude` 服务态度、`other` 其他。

### 4.2 客服工作台（`cs`、`admin` 角色）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/cs/todos` | 待办聚合计数 |
| GET | `/api/cs/orders` | 检索：orderNo / phone / status / dateFrom / dateTo / page / pageSize |
| GET | `/api/cs/orders/:id` | 全量详情：完整手机号、支付、退款、轨迹、凭证、状态流水、申诉、评价 |
| POST | `/api/cs/orders/:id/force-cancel` | `{ reason, responsibility }` |
| POST | `/api/cs/orders/:id/refund` | `{ reason }`，整单全额退款 |
| POST | `/api/cs/orders/:id/arbitrate` | `{ description }`，客服主动介入，生成 appeal 工单 |
| GET | `/api/cs/tickets` | 工单列表：type / status / page / pageSize |
| GET | `/api/cs/tickets/:id` | 工单详情（含订单摘要、用户/骑士信息、历史工单） |
| POST | `/api/cs/tickets/:id/resolve` | `{ result: 'refund' \| 'reject', remark }` |

待办结构：

```json
{
  "appealPending": 2,
  "escalated": 1,
  "timeoutAccept": 3,
  "timeoutDeliver": 1,
  "riderCancelToday": 2,
  "badReviews": 1
}
```

统计口径：
- `appealPending`：appeal 工单 status ∈ open / processing / escalated；
- `escalated`：status = escalated；
- `timeoutAccept`：ACCEPTED 且 acceptedAt 早于 60 分钟前；
- `timeoutDeliver`：PICKED_UP 且 pickedAt 早于 90 分钟前；
- `riderCancelToday`：当日 cancelBy = rider 的订单；
- `badReviews`：type = complaint 且 status = open。

## 5. 关键规则

### 5.1 评价
1. 仅订单所属用户、订单状态 COMPLETED、`completedAt` 在 7 天内可评价；
2. `order_id` 唯一，重复提交返回 40046；
3. rating 为 1–5 整数，tags 仅白名单，content ≤ 50 字；
4. 评分聚合：最近 100 条评价算术平均，保留一位小数；`rating_count` 为全部评价数，不足 5 条时前端展示「暂无足够评分」，接单资格不受评分限制；
5. rating ≤ 2 时自动创建 complaint 工单（source=system，status=open）。

### 5.2 退款
1. 退款金额等于订单 `total_cents`，整单全额；一单最多一笔退款（`uk_refund_order`）；
2. 必须有已支付成功的支付单，否则 40052；
3. 模拟渠道即时成功：同一事务内写 refunds（status=success）、订单置 REFUNDED、写状态流水；
4. 重复退款返回 40053；并发冲突返回 40904；
5. 用户取消已支付订单原因默认「用户主动取消」；客服退款/强制取消必须填写原因。

### 5.3 申诉与仲裁
1. 可申诉状态：PICKED_UP、DELIVERED、COMPLETED（完成后 24 小时内）；
2. 同一订单存在 open / processing / escalated 的 appeal 时不可重复申诉（40050）；
3. images ≤ 3，description 10–500 字；
4. 发起后订单置 ARBITRATING，记录 `prev_order_status`；若原状态为 COMPLETED，对应 `rider_incomes.status` 置 frozen；
5. 裁定驳回：订单恢复 `prev_order_status`，收益 frozen → settled，工单 resolved；
6. 裁定退款：生成全额退款单，订单 REFUNDED，收益置 revoked，工单 resolved；
7. 客服可对 PICKED_UP / DELIVERED / COMPLETED（24h 内）主动介入，生成 source=cs 的 appeal 工单；
8. 首次响应：客服查看详情不计，执行裁定时写入 `first_response_at`（为空时）；
9. 定时任务每小时将创建超过 24 小时且无首次响应的 open 工单置 escalated。

### 5.4 客服取消
- 未支付 → CANCELLED；
- 已支付 → 全额退款 → REFUNDED；
- 必须填写原因与责任方（user / rider / platform），否则 40054；
- 所有客服动作写 `workbench_logs`。

### 5.5 权限与脱敏
- `/api/cs/*` 仅 cs / admin；
- 用户接口校验订单归属；
- 客服可见完整手机号与地址；用户订单详情仍展示脱敏骑士手机号。

## 6. 错误码

| code | HTTP | 场景 |
| --- | --- | --- |
| 40045 | 400 | 当前订单状态不可评价 |
| 40046 | 400 | 该订单已评价 |
| 40047 | 400 | 已超过 7 天评价时限 |
| 40048 | 400 | 当前订单状态不可申诉 |
| 40049 | 400 | 已完成订单超过 24 小时，无法申诉 |
| 40050 | 400 | 该订单已有进行中的申诉 |
| 40051 | 400 | 工单已处理 |
| 40052 | 400 | 该订单无成功支付记录，无法退款 |
| 40053 | 400 | 该订单已退款 |
| 40054 | 400 | 请填写取消原因与责任方 |
| 40055 | 400 | 工单状态不允许当前操作 |
| 40904 | 409 | 订单/工单状态已变化，请刷新 |

## 7. 定时任务

在 `jobs/exceptionJobs.ts` 注册：
- `0 * * * *`：申诉超时升级（>24h 未首次响应 → escalated）；
- `30 * * * *`：全量重算骑士评分（最近 100 条）。

## 8. 小程序端

### 8.1 用户端
- 订单详情：新增退款卡（金额/流水号/时间）、评价卡、申诉卡；状态文案与配色覆盖 REFUNDING / REFUNDED / REFUND_FAILED / ARBITRATING；
- 已支付未取件订单展示「取消并退款」；二次确认文案展示退款金额；
- 已完成且未评价展示「评价骑士」入口，已评价展示星级；
- 已取件/已送达/24h 内已完成展示「发起申诉」入口；
- 新增页面：`packages/user/pages/review/create`、`packages/user/pages/appeal/create`；
- 订单列表 tab 增加「已完成」「退款/仲裁」。

### 8.2 客服工作台
- 改造首页为待办聚合：申诉待响应、超时订单、骑士取消、差评四组卡片，展示数量并跳转；
- 新增页面：
  - `packages/cs/pages/orders/index`：检索（订单号/手机号/状态/日期，筛选可折叠）+ 卡片列表；
  - `packages/cs/pages/order/detail`：全量详情 + 底部操作栏（强制取消 / 发起退款 / 介入仲裁）；
  - `packages/cs/pages/tickets/index`：申诉/差评工单列表；
  - `packages/cs/pages/ticket/detail`：工单详情 + 裁定（全额退款 / 驳回 + 说明）；
- 新增 `api/cs.ts`；更新时间/金额/标签等常量到 `utils/order.ts`。

## 9. 迁移与验证

迁移：`20261110000013` refunds、`...14` reviews、`...15` tickets、`...16` workbench_logs、`...17` rider_incomes 增列。

验证清单（`server/scripts/m4-e2e.ts`，验证后删除）：
1. 迁移执行成功，表与索引存在；
2. 评价：未完成订单被拒；7 天外被拒；正常评价成功；重复评价 40046；评分聚合正确；≤2 星生成 complaint 工单；
3. 退款：待接单取消 → REFUNDED + 退款单；重复取消不产生第二笔；已取件不可自助取消；
4. 申诉：已取件发起 → ARBITRATING；自动确认跳过；驳回恢复 PICKED_UP；再次申诉裁定退款 → REFUNDED + 收益 revoked；
5. 客服：待办计数正确；检索命中；强制取消未支付订单；退款已支付订单；权限校验用户 token 403；
6. 超时升级：构造 24h 前工单，任务执行后 escalated；
7. 前端 `npm run type-check`、后端 `npm run build`、`npm run build:mp-weixin` 全部通过。

## 10. 风险与取舍

- **收益冲正**：M4 采用状态标记（frozen / revoked），不做资金反向流水，符合模拟资金场景；
- **违规计数**：用户取消已接单订单的骑士违规记录随 FR-11 处罚模块在后续实现；
- **补偿券**：与计价抵扣耦合，留待 M5 计价配置阶段；
- **部分退款**：当前只做整单全额，schema 用一单唯一退款单约束，后续扩展需去掉唯一索引。
