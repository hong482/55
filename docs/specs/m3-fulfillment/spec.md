# M3 履约阶段规格说明（认证审核 · 订单池 · 抢单 · 取件 · 送达 · 自动确认）

| 项目 | 内容 |
| --- | --- |
| 阶段 | M3（对应 PRD FR-05 / FR-06 / FR-07 / FR-08 结算、系统设计 §6 / §8.3 / §9.2 / §10 / §14） |
| 前置 | M2 已完成：计价、下单、模拟支付、支付超时；订单状态仅 PENDING_PAYMENT / PENDING_ACCEPT / CANCELLED |
| 完成标志 | 用户端与骑士端跑通「认证 → 审核 → 开开关 → 订单池 → 抢单 → 取件 → 送达 → 确认收货 → 收益入账」完整闭环 |
| 约束 | 不引入 Redis/BullMQ；骑士与用户共用微信身份（JWT role = user，通过 riders.user_id 关联）；先到先得；服务费 10% 从骑士收入扣除且不向用户展示 |

---

## 1. 范围

### 1.1 本期包含

1. 骑士实名认证提交、审核状态查询、管理员审核（通过/驳回）。
2. 接单开关、骑士位置上报、接单资格校验。
3. 附近订单池（抢单半径默认 3km，按距离过滤 + 排序）。
4. 原子抢单（条件更新，无分布式锁）。
5. 骑士到达取件点、确认取件（取件码/照片至少其一）、确认送达（凭证照片必填）、骑士取消（回池 + 当日取消次数 + 3 次封禁至次日 0 点）。
6. 骑士位置轨迹上报（订单进行中，≥10 秒间隔，单订单保留最近 240 点）。
7. 用户确认收货、已送达 24 小时自动确认、骑士收益入账与收益明细。
8. 无人接单扩圈任务（待接单满 15 分钟 +1km，上限 10km）。
9. 图片上传（认证/送达凭证，本地磁盘）。
10. 骑士端 6 个页面、管理员认证审核页、用户订单详情骑士卡片与确认收货。

### 1.2 明确不在本期

- 退款单、申诉仲裁、客服工作台（M4）；用户取消待接单订单仍沿用 M2 限制。
- 评价与评分聚合（M4），本期 rating 默认 5.0、ratingCount 0，不影响接单。
- 预约单、提现、订阅消息、WebSocket 推送、Redis GEO。

---

## 2. 数据模型变更

迁移文件（顺序递增，`.cjs`）：

| 文件 | 内容 |
| --- | --- |
| `server/migrations/20261110000008-create-riders.cjs` | riders 表 |
| `server/migrations/20261110000009-create-rider-certifications.cjs` | rider_certifications 表 |
| `server/migrations/20261110000010-create-order-tracks.cjs` | order_tracks 表 |
| `server/migrations/20261110000011-create-rider-incomes.cjs` | rider_incomes 表 |
| `server/migrations/20261110000012-alter-orders-for-dispatch.cjs` | orders 增列 |

### 2.1 riders

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT UNSIGNED PK | — |
| user_id | BIGINT UNSIGNED NOT NULL | 唯一，关联 users |
| real_name | VARCHAR(32) NOT NULL | 认证姓名 |
| phone | VARCHAR(20) NOT NULL | 认证手机号 |
| cert_status | VARCHAR(16) NOT NULL DEFAULT 'pending' | pending / approved / rejected |
| rating | DECIMAL(2,1) NOT NULL DEFAULT 5.0 | 评分 |
| rating_count | INT NOT NULL DEFAULT 0 | 评价数 |
| completed_orders | INT NOT NULL DEFAULT 0 | 已完成单数 |
| active_orders | INT NOT NULL DEFAULT 0 | 进行中订单数 |
| accept_enabled | TINYINT NOT NULL DEFAULT 0 | 接单开关 |
| banned_until | DATETIME NULL | 封禁到期（取消超限） |
| cancel_count_today | INT NOT NULL DEFAULT 0 | 当日取消次数 |
| cancel_count_date | DATE NULL | 取消次数所属日期，跨日重置 |
| last_lng / last_lat | DECIMAL(10,6) NULL | 最近位置 |
| last_located_at | DATETIME NULL | 最近定位时间 |
| created_at / updated_at | DATETIME NOT NULL | — |

索引：`uk_rider_user(user_id)`、`idx_cert_status(cert_status)`、`idx_accept(accept_enabled, banned_until)`。

### 2.2 rider_certifications

id、rider_id、real_name、id_card_no（脱敏：前 6 后 4）、id_card_front、id_card_back、service_area、status（pending/approved/rejected）、reject_reason(200)、reviewed_by BIGINT NULL、reviewed_at DATETIME NULL、created_at、updated_at。索引 `idx_rider_cert(rider_id, created_at)`。

### 2.3 order_tracks

id、order_id、rider_id、lng DECIMAL(10,6)、lat DECIMAL(10,6)、reported_at DATETIME、created_at、updated_at。索引 `idx_track_order(order_id, reported_at)`、`idx_track_rider(rider_id, reported_at)`。

### 2.4 rider_incomes

id、rider_id、order_id（唯一）、amount_cents INT、platform_fee_cents INT、settled_at DATETIME、created_at、updated_at。索引 `uk_income_order(order_id)`、`idx_income_rider(rider_id, settled_at)`。

### 2.5 orders 增列

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| grab_radius_m | INT NOT NULL DEFAULT 3000 | 当前抢单半径 |
| expand_count | INT NOT NULL DEFAULT 0 | 扩圈次数 |
| last_expand_at | DATETIME NULL | 最近扩圈时间 |
| pool_at | DATETIME NULL | 进入订单池时间（支付成功时写入） |
| arrived_at | DATETIME NULL | 骑士到达取件点时间 |
| pickup_code | VARCHAR(32) NULL | 取件码凭证 |
| pickup_photo | VARCHAR(255) NULL | 取件照片凭证 |
| delivery_photo | VARCHAR(255) NULL | 送达凭证照片 |
| delivery_note | VARCHAR(200) NULL | 送达说明 |

新增索引：`idx_pool_at(status, pool_at)`。

---

## 3. 后端实现

### 3.1 状态常量（`server/src/modules/order/order-status.ts`）

新增 `ACCEPTED`、`PICKED_UP`、`DELIVERED`、`COMPLETED`；保留 `PENDING_PAYMENT`、`PENDING_ACCEPT`、`CANCELLED`。

### 3.2 新增模型（`server/src/models/`）

`Rider.ts`、`RiderCertification.ts`、`OrderTrack.ts`、`RiderIncome.ts`；`Order.ts` 增加上述 9 个字段。`models/index.ts` 增加关联：

- `User.hasOne(Rider, { as: 'riderProfile' })` / `Rider.belongsTo(User)`
- `Rider.hasMany(RiderCertification, { as: 'certifications' })`
- `Order.hasMany(OrderTrack, { as: 'tracks' })`
- `Rider.hasMany(RiderIncome, { as: 'incomes' })`、`Order.hasOne(RiderIncome, { as: 'income' })`

### 3.3 配置（`server/src/config/dispatch.ts`）

```ts
export const DISPATCH = {
  defaultGrabRadiusM: 3000,
  maxGrabRadiusM: 10000,
  expandStepM: 1000,
  expandAfterMs: 15 * 60 * 1000,
  maxActiveOrders: 4,
  minRating: 4.0,
  minRatingCount: 5,
  acceptDeadlineForPoolMs: 30 * 60 * 1000,
  trackMinIntervalMs: 10 * 1000,
  trackMaxPoints: 240,
  autoCompleteAfterMs: 24 * 60 * 60 * 1000,
  maxCancelsPerDay: 3,
};
```

### 3.4 工具（`server/src/utils/mask.ts`）

- `maskPhone(phone)` → `138****8000`
- `maskIdCard(no)` → 前 6 + `********` + 后 4
- `maskAddress(address)` → 去掉末尾门牌号（`\s*\d+[-号]?.*$` 或末尾 `X栋X单元...`），追加「附近」；空结果回退原值前 12 字

### 3.5 rider 模块（`server/src/modules/rider/`）

路由 `rider.routes.ts`，统一 `authenticate`（role=user，微信身份）：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/rider/certification` | 提交认证：realName、phone、idCardNo(18 位)、idCardFront、idCardBack、serviceArea |
| GET | `/api/rider/profile` | 认证状态、评分、进行中单数、开关、资格 reasons、最近认证驳回原因 |
| PUT | `/api/rider/accept-switch` | `{ enabled: boolean }`，开启需 approved |
| POST | `/api/rider/location` | `{ lng, lat }` 更新骑士位置 |
| GET | `/api/rider/orders/pool` | `lng?、lat?、sort=created|distance|income、page、pageSize` |
| GET | `/api/rider/orders/active` | 进行中订单（ACCEPTED/PICKED_UP） |
| GET | `/api/rider/orders/:id` | 骑士本人订单详情（含状态流水、轨迹最新点） |
| POST | `/api/rider/orders/:id/grab` | 抢单，body 可带 `{ lng, lat }` 刷新位置 |
| POST | `/api/rider/orders/:id/arrive` | 到达取件点（ACCEPTED） |
| POST | `/api/rider/orders/:id/pickup` | `{ code?, photo? }` 至少其一，ACCEPTED → PICKED_UP |
| POST | `/api/rider/orders/:id/deliver` | `{ photo, note? }`，PICKED_UP → DELIVERED |
| POST | `/api/rider/orders/:id/track` | `{ lng, lat }`，ACCEPTED/PICKED_UP，≥10 秒 |
| POST | `/api/rider/orders/:id/cancel` | `{ reason }`（vehicle/contact/item/other），ACCEPTED → PENDING_ACCEPT |
| GET | `/api/rider/incomes` | 收益汇总 + 明细分页 |

服务 `rider.service.ts` 关键函数：

- `submitCertification(userId, input)`：已 approved 拒绝；pending 拒绝重复提交；rejected/none 允许重新提交。事务内 upsert riders（cert_status=pending）并插入认证记录（身份证脱敏）。
  - 错误码：40031「认证审核中，请勿重复提交」；40032「已认证通过，无需重复提交」。
- `getRiderByUser(userId)` / `getOrCreateRider(userId)`。
- `computeQualification(rider)` → `{ eligible, reasons: string[] }`，规则顺序：认证、开关、封禁、进行中上限、评分（ratingCount ≥ 5 才生效）。
- `getProfile(userId)`：返回 profile + qualification + 最近认证（status/rejectReason）。
- `setAcceptSwitch(userId, enabled)`：开启前 `certStatus === approved`，否则 40033「请先完成实名认证」。
- `updateLocation(userId, lng, lat)`。
- `listPool(userId, query)`：先取骑士位置（query 优先，其次 last_lng/last_lat，均无则 40034「请先上报位置」）；矩形预过滤 + haversine 精过滤 `distance ≤ grab_radius_m`；排除本人发布的订单；返回 `{ list, total, page, pageSize, eligible, reasons, radiusM }`；列表项含 `distanceM`、`riderIncomeCents`、模糊地址、脱敏电话。
- `grabOrder(userId, orderId, location?)`：`computeQualification` 不通过 → 403/40035 并返回 reasons[0]；校验距离 ≤ 订单 `grabRadiusM`（40036「超出抢单半径」）；事务内：
  1. `Order.update({ riderId, status: ACCEPTED, acceptedAt: now, version: literal('version + 1') }, { where: { id, status: PENDING_ACCEPT, riderId: null } })`，影响 0 行 → 409 40903「订单已被抢走」；
  2. `Rider.update({ activeOrders: literal('GREATEST(active_orders + 1, 0)') }, { where: { id, certStatus:'approved', acceptEnabled:true, activeOrders: { [Op.lt]: 4 }, bannedUntil 为空或已过期 } })`，影响 0 行 → 40037「接单已达上限或资格变化」；
  3. 写 order_status_logs（PENDING_ACCEPT → ACCEPTED，operator=rider）。
- `arrivePickup`、`pickupOrder`、`deliverOrder`、`cancelByRider`：均校验 `order.riderId === rider.id` 与状态；取消时事务内订单回到 PENDING_ACCEPT（riderId=null、acceptedAt=null、pool_at=now、version+1）、`active_orders - 1`、当日取消次数 +1（跨日重置），达到 3 次设置 `banned_until = 次日 0 点`，写流水（operator=rider，remark=中文原因）。
- `reportTrack`：状态与归属校验，10 秒间隔校验（40038「位置上报过于频繁」），插入轨迹并删除超出 240 条的最旧记录，同时更新 riders 最近位置。
- `listIncomes(userId, page, pageSize)`：`{ summary: { totalCents, todayCents, orderCount }, list, total, page, pageSize }`。

中文取消原因映射：vehicle→车辆故障、contact→联系不上用户、item→物品违规、other→其他。

### 3.6 订单状态与用户侧（`order-state.service.ts` / `order.service.ts`）

- `applyPaymentSuccess`：订单置 PENDING_ACCEPT 时同时写 `poolAt = now`、`grabRadiusM = DISPATCH.defaultGrabRadiusM`。
- 新增 `completeOrder(orderId, actor: {type,id})`：DELIVERED → COMPLETED，写 completedAt、version+1、流水；事务内插入 `rider_incomes`（唯一 order_id，重复跳过）、`rider.completed_orders + 1`、`rider.active_orders - 1`。
- 新增 `autoCompleteDeliveredOrders(limit=100)`：`status=DELIVERED AND delivered_at < now-24h` 逐单事务完成，operator=system。
- `getOrderDetail`：附加 `rider`（姓名、评分、完成单数、`phoneMasked`、`phone` 仅对订单归属用户返回）、`arrivedAt`、`pickupCode`、`deliveryNote`、`deliveryPhoto`、`latestTrack`。
- 新增 `confirmOrder(userId, orderId)`：归属校验，仅 DELIVERED，调用 `completeOrder`，重复确认幂等返回当前订单。
- 新增 `getOrderTrack(userId, orderId)`：归属校验，返回 `{ latest: {lng,lat,reportedAt} | null, points: [...] }`（points 限最近 30 分钟）。
- `toOrderDto` 补齐新增字段（不下发 pickupCode 给非归属方）。

用户路由新增：`POST /api/orders/:id/confirm`、`GET /api/orders/:id/track`。

### 3.7 dispatch 模块

`server/src/modules/dispatch/dispatch.service.ts`：

- `expandPendingOrders(limit=200)`：扫描 `status=PENDING_ACCEPT AND pool_at <= now-15min AND grab_radius_m < 10000`，且 `last_expand_at` 为空或 ≤ now-15min；更新 `grab_radius_m += 1000`、`expand_count + 1`、`last_expand_at = now`；返回扩圈数量。
- `cleanupTracks(days=1)`：删除 `reported_at < now-24h` 的轨迹。

### 3.8 管理员模块（`server/src/modules/admin/`）

`admin.routes.ts`（`authenticate` + `requireRole('admin')`）：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/admin/riders/pending` | 待审核认证列表（含骑士资料与提交时间） |
| POST | `/api/admin/riders/:id/review` | `{ approved: boolean, rejectReason? }`，`:id` 为认证记录 id |

- 事务内更新认证记录（status、reviewed_by、reviewed_at、reject_reason）与 riders.cert_status；驳回必须填原因（40039「请填写驳回原因」）；仅 pending 可审核（40040「该认证已处理」）。审核通过不自动开启接单开关。

### 3.9 图片上传（`server/src/modules/upload/`）

- 新增依赖 `multer`、`@types/multer`。
- `POST /api/uploads`（authenticate，role user/admin），字段 `file`，限制 5MB，仅 jpg/png；保存到 `server/uploads/YYYYMM/随机名.ext`；返回 `{ url: '/uploads/YYYYMM/xxx.jpg' }`。
- `app.ts` 注册 `app.use('/uploads', express.static(env.uploadDir))`，env 增加 `UPLOAD_DIR`（默认 `./uploads`）。
- 错误 40041「仅支持 jpg/png 图片」、40042「图片不能超过 5MB」。

### 3.10 定时任务

`server/src/jobs/dispatchJobs.ts`，在 `server.ts` 启动：

- 每 5 分钟：`expandPendingOrders`
- 每 10 分钟：`autoCompleteDeliveredOrders`
- 每日 03:00：`cleanupTracks`

`server/src/app.ts` 注册 `riderRouter`、`adminRouter`、`uploadRouter`。

---

## 4. 前端实现

### 4.1 路由（`client/src/pages.json` rider 分包）

```
pages/index/index        骑士工作台
pages/pool/index         附近订单池
pages/orders/index       进行中订单
pages/order/detail       骑士订单详情
pages/cert/index         实名认证
pages/income/index       收益明细
```

admin 分包新增 `pages/riders/index`（认证审核）。

### 4.2 API 封装

- 新增 `client/src/api/rider.ts`：上述 rider 接口类型与函数（`getRiderProfile`、`submitCertification`、`setAcceptSwitch`、`reportLocation`、`getOrderPool`、`grabOrder`、`listActiveRiderOrders`、`getRiderOrderDetail`、`arrivePickup`、`pickupOrder`、`deliverOrder`、`cancelRiderOrder`、`reportTrack`、`listRiderIncomes`）。
- 新增 `client/src/api/admin.ts`：`listPendingCertifications`、`reviewCertification`。
- 新增 `client/src/api/upload.ts`：`uploadImage(filePath)`，`uni.uploadFile` 携带 Bearer token，返回完整 URL（BASE_URL + url）；BASE_URL 从 request.ts 导出。
- `client/src/api/order.ts`：`OrderItem` 增加 `rider`、`arrivedAt`、`deliveryPhoto`、`deliveryNote`、`latestTrack`；新增 `confirmReceipt`、`getOrderTrack`。
- `client/src/utils/order.ts`：补全 `ACCEPTED/PICKED_UP/DELIVERED/COMPLETED` 文案；新增 `RIDER_CANCEL_REASON_TEXT`。

### 4.3 骑士端页面

- `pages/index/index`：认证状态卡（未提交/审核中/已驳回+原因/已通过）、接单开关（`@change` 中读 `e.detail.value`）、资格原因列表、进行中订单数、今日收益、入口（订单池/进行中/收益/认证）、切换角色。`onShow` 拉取 profile，未登录 `reLaunch` 首页。
- `pages/pool/index`：资格提示条、排序切换（时间/距离/收入）、订单卡片（模糊取送地址、距离、预计收入、重量、期望取件时间、下单时间）、抢单按钮；抢单前 `uni.getLocation` 上报位置；成功 toast 后跳详情，失败 toast 后刷新。
- `pages/orders/index`：进行中列表，点击进详情。
- `pages/order/detail`：完整取送地址与联系人、拨打按钮（`uni.makePhoneCall`，展示脱敏号码）、状态操作：
  - ACCEPTED：已到达取件点、确认取件（取件码输入 / 拍照上传至少其一）、取消订单（原因选择）
  - PICKED_UP：确认送达（拍照必填 + 说明）
  - DELIVERED：等待用户确认
  - 页面 `onShow` 启动 15 秒位置上报（`reportLocation` + `reportTrack`），`onHide/onUnload` 停止。
- `pages/cert/index`：表单（姓名、手机号、身份证号、正反面拍照上传、服务区域）+ 状态/驳回原因展示，提交后返回工作台。
- `pages/income/index`：汇总卡 + 明细列表（单号、收入、服务费、入账时间）。

### 4.4 用户端

`client/src/packages/user/pages/order/detail.vue`：

- 新增骑士卡片（姓名、评分、完成单数、脱敏手机号 + 拨打）——`order.rider` 存在时展示。
- 状态文案与配色补充 ACCEPTED / PICKED_UP / DELIVERED / COMPLETED。
- DELIVERED 展示送达凭证图与送达说明，底部「确认收货」按钮（二次确认 → `confirmReceipt`）。
- 轮询条件扩展为 PENDING_ACCEPT / ACCEPTED / PICKED_UP / DELIVERED（3 秒）。

### 4.5 管理员端

`client/src/packages/admin/pages/index/index.vue` 增加「骑士认证审核」入口；新增 `packages/admin/pages/riders/index.vue` 列表（姓名、手机号、服务区域、提交时间、通过/驳回按钮），驳回弹窗填写原因，操作后刷新。

---

## 5. 接口错误码

| 码 | 场景 |
| --- | --- |
| 40031 | 认证审核中，请勿重复提交 |
| 40032 | 已认证通过，无需重复提交 |
| 40033 | 请先完成实名认证 |
| 40034 | 请先上报位置 |
| 40035 | 不满足接单资格（附具体原因） |
| 40036 | 超出抢单半径 |
| 40037 | 接单已达上限或资格变化 |
| 40038 | 位置上报过于频繁 |
| 40039 | 请填写驳回原因 |
| 40040 | 该认证已处理 |
| 40041/40042 | 图片格式/大小不符合要求 |
| 40043 | 取件需提供取件码或照片 |
| 40044 | 订单状态不允许该操作 |
| 40903 | 订单已被抢走 |

---

## 6. 验证方案

### 6.1 静态检查

- 后端：`server` 下 `npm run build`（tsc 无错误）。
- 前端：`client` 下 `npm run type-check`、`npm run build:mp-weixin`。

### 6.2 接口端到端（临时脚本 `server/scripts/m3-e2e.mjs`，验证后删除）

1. 管理员登录；骑士 A/B 微信登录；用户 U 微信登录。
2. 骑士 A 提交认证 → 管理员待审列表可见 → 审核通过；重复提交返回 40032。
3. 骑士 B 未认证开启开关 → 40033；骑士 A 开启开关成功。
4. 用户创建两条地址、下单并模拟支付 → 订单 PENDING_ACCEPT，`poolAt` 非空。
5. 骑士 A 订单池可见该单（距离/收入正确）；骑士 B 未认证时抢单 → 40035。
6. 骑士 A、B（B 通过认证后）并发抢同一单 → 仅 1 个 200，另一个 40903。
7. 抢单成功者：arrive → pickup（code）→ deliver（photo=上传接口返回 URL）→ 订单 DELIVERED。
8. 用户确认收货 → COMPLETED；骑士收益明细新增 1 条 `total - platformFee`；`activeOrders` 减 1、`completedOrders` +1。
9. 重复确认收货 → 幂等成功，不重复入账。
10. 骑士取消：新单支付 → 抢单 → cancel(vehicle) → 订单回 PENDING_ACCEPT、riderId=null、activeOrders 归零；连续 3 次后 `bannedUntil` 为次日 0 点且第 4 次抢单被拒。
11. 上传接口：jpg 成功返回 URL，txt 返回 40041。
12. 扩圈：SQL 将某待接单订单 `pool_at` 回拨 16 分钟，`tsx -e` 调用 `expandPendingOrders()` → `grab_radius_m=4000`、`expand_count=1`。
13. 自动确认：SQL 将已送达订单 `delivered_at` 回拨 25 小时，`tsx -e` 调用 `autoCompleteDeliveredOrders()` → COMPLETED 且收益入账一次。

### 6.3 手工界面验收

微信开发者工具导入 `client/dist/build/mp-weixin`，按 6.2 流程走通骑士端与用户端页面，确认开关、抢单、取件、送达、确认收货、收益、管理员审核可操作。

---

## 7. 风险与取舍

1. 抢单正确性依赖条件 UPDATE，不使用 Redis 锁；并发测试以接口并发验证。
2. 评分门槛在 ratingCount < 5 时不生效，与 PRD 一致；评价在 M4 实现。
3. 抢单半径/接单上限本期用常量（`config/dispatch.ts`），M5 再接入管理员配置。
4. 图片存本地磁盘，仅课程演示；接口预留 URL 字段，后续可切 OSS。
5. 用户取消待接单订单的退款仍属 M4，本期不放开。
