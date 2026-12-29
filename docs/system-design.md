# 同城跑腿小程序平台 · 系统设计文档

| 项目 | 内容 |
| --- | --- |
| 文档版本 | v1.0 |
| 配套文档 | 《产品需求文档》docs/prd.md |
| 前端 | uni-app（Vue3 + TypeScript），一套代码编译微信/支付宝/抖音小程序；用户、骑士、客服、管理员四类角色同一工程分包 |
| 后端 | Node.js 20 + Express + Sequelize |
| 存储 | MySQL 8（业务数据）+ Redis 7（缓存/延时任务/在线位置） |
| 部署 | 单机 Docker Compose（课程实验） |

---

## 1. 设计目标与约束

1. 支撑 PRD 中的 P0 闭环，四类角色共用一套后端服务与一个小程序工程。
2. 金额、订单状态、抢单结果必须由服务端强一致保证，客户端只做展示。
3. 支付以「可替换渠道」方式接入：本期跑模拟渠道，后续替换为微信支付而不改业务代码。
4. 多端以微信为首发，支付宝/抖音通过跨端框架与平台适配层扩展，业务规则与页面不复制三套。
5. 客服与管理员不建设独立 Web 后台，工作台以小程序角色分包实现。
6. 课程实验场景下控制复杂度：单体服务 + 分层模块，不引入微服务、消息中间件。
7. 所有时限（支付超时、无人接单、自动确认）由服务端定时任务驱动。

---

## 2. 总体架构

```text
┌──────────────────────────────────────────────────────┐
│ 小程序（uni-app，一套工程四个角色分包）                    │
│ 用户端 · 骑士端 · 客服工作台 · 管理工作台                  │
│ 地图选点 · 定位 · 模拟支付 · 轮询订单状态 · 平台适配层      │
└───────────────────────┬──────────────────────────────┘
                        │ HTTPS / JSON
┌───────────────────────▼──────────────────────────────┐
│ Nginx（反向代理、静态资源、限流）                          │
└───────────────────────┬──────────────────────────────┘
┌───────────────────────▼──────────────────────────────┐
│ Node.js 单体服务（Express）                             │
│  ├ 接入层：路由 / 参数校验 / 鉴权 / 统一响应               │
│  ├ 业务层：订单 / 计价 / 抢单 / 支付 / 退款 / 评价 / 工单   │
│  ├ 任务层：node-cron 定时任务 + BullMQ 延时队列            │
│  └ 数据层：Sequelize 模型 / Redis 客户端                  │
└───────┬───────────────────────┬──────────────────────┘
        │                       │
┌───────▼────────┐      ┌───────▼────────┐      ┌──────────────┐
│ MySQL 8        │      │ Redis 7        │      │ 对象存储/本地 │
│ 订单/支付/用户  │      │ GEO/缓存/队列   │      │ 认证与凭证图片│
└────────────────┘      └────────────────┘      └──────────────┘
```

说明：

- 客服与管理员不再单独建设 Web 后台，而是同一小程序内的「客服工作台」「管理工作台」分包，登录后按角色进入；移动端以列表 + 详情 + 底部操作栏为主。
- 用户端与骑士端通过角色切换进入，避免维护多个小程序；客服、管理员使用账号密码登录，不绑定微信身份。
- 状态刷新采用 3 秒轮询；WebSocket 作为预留，不进入本期实现。
- 支付宝/抖音端不改变后端接口与数据模型，只替换平台适配层实现。

---

## 3. 技术选型

| 层 | 选型 | 理由 |
| --- | --- | --- |
| 小程序 | uni-app（Vue3 + TypeScript） | 一套代码编译微信/支付宝/抖音小程序，条件编译处理平台差异，四角色分包 |
| 服务端框架 | Express 4 + TypeScript | 结构简单、生态成熟，类型约束降低金额与状态出错概率 |
| ORM | Sequelize 6 | 迁移与模型定义清晰，课程演示易读 |
| 数据库 | MySQL 8 | 事务保证抢单与支付的原子性 |
| 缓存/队列 | Redis 7 + BullMQ | 延时任务（超时关闭、自动确认）与在线位置 GEO |
| 定时任务 | node-cron | 分钟级扫描类任务（扩圈、超时提醒） |
| 鉴权 | JWT + 角色声明 | 无状态，四类角色共用 |
| 图片 | 本地磁盘（开发）+ 可切换 OSS | 课程环境不依赖云账号 |
| 日志 | pino | 结构化日志，便于排查 |

### 3.1 客户端跨端设计

一套 uni-app 工程，通过 `pages.json` 分包与 `manifest.json` 平台配置编译为不同平台小程序。业务页面与接口调用完全复用，平台差异收敛到 `adapters/` 下的四个接口。

| 能力 | 微信（首发） | 支付宝（预留） | 抖音（预留） |
| --- | --- | --- | --- |
| 登录 | `uni.login({ provider: 'weixin' })` | `uni.login({ provider: 'alipay' })` | `uni.login({ provider: 'toutiao' })` |
| 支付 | `uni.requestPayment` | `uni.requestPayment` / `my.tradePay` | `uni.requestPayment` / `tt.pay` |
| 定位 | `uni.getLocation` | `uni.getLocation` | `uni.getLocation` |
| 地图选点 | `uni.chooseLocation` | `uni.chooseLocation` | `uni.chooseLocation` |
| 订阅消息 | `uni.requestSubscribeMessage` | 同名 API | 同名 API |

适配层接口：

```ts
// client/src/adapters/types.ts
export interface PlatformAdapter {
  readonly platform: 'weixin' | 'alipay' | 'toutiao';
  login(): Promise<{ code: string; platform: string }>;
  pay(params: Record<string, unknown>): Promise<'success' | 'cancel' | 'fail'>;
  getLocation(): Promise<{ lng: number; lat: number }>;
  chooseLocation(): Promise<{ address: string; lng: number; lat: number }>;
  subscribe(tmplIds: string[]): Promise<void>;
}
```

- 页面层禁止直接调用 `wx.*` / `my.*` / `tt.*`，只能调用 `adapters` 暴露的方法；`#ifdef MP-WEIXIN` 等条件编译只允许出现在 `adapters/` 内。
- 登录接口统一为 `POST /api/auth/mini-login`，请求体 `{ platform, code }`，服务端按平台调用对应 `code2session`，把 `platform + openid` 作为账号唯一标识；同主体多端账号合并使用各平台可用的统一标识（微信 `unionid`、支付宝 `user_id`、抖音 `union_id`），没有则按手机号合并。
- 模拟支付在所有端表现一致：弹出平台无关的确认组件，确认后调用 `/api/payments/:paymentNo/mock-confirm`；正式支付时由 `adapters/pay.ts` 决定拉起哪个平台的收银台。
- 客服与管理员工作台使用同一套移动端组件（卡片列表、详情页、底部操作栏），不引入桌面端表格组件。

---

## 4. 工程目录

### 4.1 小程序端

```text
client/
├─ src/
│  ├─ pages/                  # 启动页、角色选择、登录
│  ├─ packages/
│  │  ├─ user/                # 用户端：首页、下单、订单、地址、我的
│  │  ├─ rider/               # 骑士端：订单池、进行中、收益、认证
│  │  ├─ cs/                  # 客服工作台：待办、订单检索、工单
│  │  └─ admin/               # 管理工作台：待办、订单、骑士、计价、看板、账号
│  ├─ adapters/               # login/pay/location/map/subscribe 跨端适配
│  ├─ api/                    # 请求封装、统一错误处理
│  ├─ store/                  # 登录态、角色、消息未读数
│  ├─ components/             # 移动端通用组件（卡片、状态标签、空态）
│  └─ styles/
├─ manifest.json              # 各平台 appid 与编译配置
├─ pages.json                 # 分包与页面路由
└─ package.json
```

角色分包按需加载：用户与骑士分包体积较大，客服与管理员分包仅在对应角色登录后进入，避免主包超限。

### 4.2 服务端

```text
server/
├─ src/
│  ├─ app.ts                  # Express 装配
│  ├─ config/                 # 环境配置、计价默认参数
│  ├─ middleware/             # auth、rbac、validate、errorHandler、idempotency
│  ├─ modules/
│  │  ├─ auth/                # 多端 login、JWT 签发、手机号绑定、工作台账号登录
│  │  ├─ user/                # 用户资料、地址簿
│  │  ├─ rider/               # 认证、接单开关、资格校验
│  │  ├─ order/               # 下单、状态流转、订单查询
│  │  ├─ pricing/             # 计价引擎
│  │  ├─ dispatch/            # 订单池、抢单、扩圈
│  │  ├─ payment/             # 支付抽象层、模拟渠道、微信/支付宝/抖音渠道桩
│  │  ├─ refund/              # 退款单
│  │  ├─ review/              # 评价与评分聚合
│  │  ├─ ticket/              # 工单、申诉、仲裁
│  │  ├─ cs/                  # 客服工作台接口
│  │  ├─ admin/               # 管理工作台接口
│  │  └─ notify/              # 站内消息
│  ├─ models/                 # Sequelize 模型
│  ├─ jobs/                   # 定时任务与延时队列消费者
│  └─ utils/                  # haversine、金额、单号、脱敏
├─ migrations/
├─ tests/
├─ .env.example
└─ package.json
```

各模块只允许通过 service 层互相调用，禁止跨模块直接操作对方的模型，避免订单、支付、退款三处金额口径分叉。

---

## 5. 数据库设计

### 5.1 约定

- 主键统一 `BIGINT UNSIGNED AUTO_INCREMENT`。
- 金额统一 `INT`，单位「分」，禁止浮点。
- 时间统一 `DATETIME`，服务端时区 `Asia/Shanghai`。
- 订单状态存字符串枚举（与 PRD 状态机一致），便于排查。
- 软删除仅用于地址簿，其余表用状态字段表达。

### 5.2 核心表

#### users 用户

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT | 主键 |
| platform | VARCHAR(16) | weixin / alipay / toutiao |
| openid | VARCHAR(64) | 平台内唯一标识 |
| unionid | VARCHAR(64) | 同主体多端合并用，可空 |
| phone | VARCHAR(20) | 绑定手机号 |
| nickname / avatar_url | VARCHAR | 展示信息 |
| status | VARCHAR(16) | normal / banned |
| banned_until | DATETIME | 封禁到期时间 |
| created_at / updated_at | DATETIME | — |

索引：`uk_platform_openid(platform, openid)`、`idx_unionid(unionid)`、`idx_phone(phone)`。

#### addresses 地址簿

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id / user_id | BIGINT | 归属用户 |
| contact_name / contact_phone | VARCHAR | 联系人 |
| region / detail / house_no | VARCHAR | 区域、详细地址、门牌 |
| lng / lat | DECIMAL(10,6) | 地图选点坐标 |
| tag | VARCHAR(16) | home / school / company |
| is_default | TINYINT | 默认地址 |
| deleted_at | DATETIME | 软删除 |

索引：`idx_user(user_id, deleted_at)`。

#### riders 骑士

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id / user_id | BIGINT | 关联用户 |
| real_name / phone | VARCHAR | 认证信息 |
| cert_status | VARCHAR(16) | pending / approved / rejected |
| rating | DECIMAL(2,1) | 最近 100 条均值 |
| rating_count / completed_orders | INT | 统计 |
| active_orders | INT | 进行中订单数，抢单时原子增减 |
| accept_enabled | TINYINT | 接单开关 |
| banned_until | DATETIME | 违规封禁 |
| cancel_count_today | INT | 当日取消次数 |

索引：`idx_cert_status(cert_status)`、`idx_accept(accept_enabled, banned_until)`。

#### rider_certifications 认证记录

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id / rider_id | BIGINT | 每次提交一条 |
| real_name / id_card_no | VARCHAR | 脱敏存储：仅保留前 6 后 4 |
| id_card_front / id_card_back | VARCHAR | 图片地址 |
| service_area | VARCHAR | 常用服务区域 |
| status | VARCHAR(16) | pending / approved / rejected |
| reject_reason | VARCHAR(200) | 驳回原因 |
| reviewed_by / reviewed_at | BIGINT / DATETIME | 审核人 |

#### orders 订单（核心）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT | 主键 |
| order_no | VARCHAR(32) | 业务单号，唯一 |
| user_id / rider_id | BIGINT | 双方 |
| item_type | VARCHAR(16) | 物品类型 |
| weight_kg | DECIMAL(5,2) | 重量 |
| pickup_name / pickup_phone / pickup_address | VARCHAR | 取件信息 |
| pickup_lng / pickup_lat | DECIMAL(10,6) | 取件坐标 |
| delivery_name / delivery_phone / delivery_address | VARCHAR | 收件信息 |
| delivery_lng / delivery_lat | DECIMAL(10,6) | 收件坐标 |
| distance_m | INT | 计费距离（米） |
| pricing_snapshot | JSON | 基础价/里程/重量/时段/总价 |
| total_cents | INT | 订单总额 |
| platform_fee_cents | INT | 平台服务费 |
| rider_income_cents | INT | 骑士收入 |
| status | VARCHAR(24) | 状态机取值 |
| pay_deadline / accepted_at / picked_at / delivered_at / completed_at | DATETIME | 节点时间 |
| cancel_reason / cancel_by | VARCHAR | 取消信息 |
| version | INT | 乐观锁 |
| created_at / updated_at | DATETIME | — |

索引：

- `uk_order_no(order_no)`
- `idx_user_status(user_id, status, created_at)`
- `idx_rider_status(rider_id, status, created_at)`
- `idx_pool(status, created_at)` —— 订单池扫描
- `idx_geo(status, pickup_lat, pickup_lng)` —— 附近订单范围查询
- `idx_pay_deadline(status, pay_deadline)` —— 支付超时任务

#### order_status_logs 状态流水

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id / order_id | BIGINT | — |
| from_status / to_status | VARCHAR(24) | 变更前后 |
| operator_type | VARCHAR(16) | user / rider / cs / admin / system |
| operator_id | BIGINT | 操作者 |
| remark | VARCHAR(200) | 原因/备注 |

索引：`idx_order(order_id, created_at)`。

#### order_tracks 轨迹

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id / order_id / rider_id | BIGINT | — |
| lng / lat | DECIMAL(10,6) | 上报坐标 |
| reported_at | DATETIME | 上报时间 |

只保留订单进行中与完成后 24 小时的数据，由定时任务清理。

#### payments 支付单

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT | 主键 |
| payment_no | VARCHAR(32) | 支付单号，唯一 |
| order_id / user_id | BIGINT | — |
| provider | VARCHAR(16) | mock / wechat |
| amount_cents | INT | 金额 |
| status | VARCHAR(16) | pending / paid / closed / failed |
| provider_trade_no | VARCHAR(64) | 渠道交易号 |
| idempotency_key | VARCHAR(64) | 客户端幂等键，唯一 |
| paid_at | DATETIME | 支付时间 |
| raw_payload | JSON | 渠道回调原文 |

索引：`uk_payment_no`、`uk_idem(idempotency_key)`、`idx_order(order_id, status)`。

#### refunds 退款单

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT | 主键 |
| refund_no | VARCHAR(32) | 唯一 |
| payment_id / order_id | BIGINT | 关联支付单 |
| amount_cents | INT | 退款金额 |
| reason / responsibility | VARCHAR | 原因、责任方 |
| status | VARCHAR(16) | pending / success / failed |
| refunded_at | DATETIME | 退款时间 |

索引：`uk_refund_no`、`idx_order(order_id)`。

#### rider_incomes 骑士收益

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id / rider_id / order_id | BIGINT | — |
| amount_cents | INT | 入账金额 |
| platform_fee_cents | INT | 服务费 |
| status | VARCHAR(16) | settled / frozen |
| settled_at | DATETIME | 入账时间 |

索引：`uk_order(order_id)`（防重复入账）、`idx_rider(rider_id, settled_at)`。

#### reviews 评价

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id / order_id / user_id / rider_id | BIGINT | — |
| rating | TINYINT | 1–5 |
| tags | JSON | 标签数组 |
| content | VARCHAR(50) | 文字评价 |
| created_at | DATETIME | — |

索引：`uk_order(order_id)`、`idx_rider(rider_id, created_at)`。

#### tickets 工单与申诉

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT | 主键 |
| ticket_no | VARCHAR(32) | 唯一 |
| order_id / user_id / rider_id | BIGINT | 关联对象 |
| type | VARCHAR(24) | cancel / refund / appeal / complaint |
| source | VARCHAR(16) | user / rider / cs / system |
| description | TEXT | 问题描述 |
| images | JSON | 最多 3 张 |
| status | VARCHAR(16) | open / processing / resolved / closed / escalated |
| assignee_id | BIGINT | 处理客服 |
| result / result_remark | VARCHAR | 裁定结果 |
| first_response_at / closed_at | DATETIME | 时限考核 |

索引：`idx_status(status, created_at)`、`idx_order(order_id)`。

#### pricing_configs 计价配置

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT | 主键 |
| city_code | VARCHAR(16) | 城市 |
| base_price_cents | INT | 基础价 |
| base_distance_m | INT | 基础里程（默认 3000） |
| per_km_cents | INT | 里程单价 |
| weight_rules | JSON | 重量阶梯 |
| night_fee_cents / night_start / night_end | INT / VARCHAR | 夜间加价 |
| max_amount_cents | INT | 单笔上限 |
| service_radius_m / grab_radius_m | INT | 服务/抢单半径 |
| platform_fee_rate | DECIMAL(4,3) | 服务费率 |
| min_rating | DECIMAL(2,1) | 接单最低评分 |
| is_active | TINYINT | 当前生效版本 |

索引：`idx_city_active(city_code, is_active)`。配置采用「新增版本 + 置为生效」，不做原地更新，保证可追溯。

#### compensations 补偿券

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id / user_id | BIGINT | 领取人 |
| amount_cents | INT | 券面金额 |
| source_ticket_id | BIGINT | 来源工单 |
| issued_by | BIGINT | 发放客服 |
| status | VARCHAR(16) | unused / used / expired |
| expire_at / used_at | DATETIME | 有效期与使用时间 |

索引：`idx_user(user_id, status)`。本期仅支持客服发放、下单时抵扣一次；活动类优惠券不进入本期。

#### admins / admin_logs

`admins`：id、username、password_hash（bcrypt）、role（cs/admin）、status。
`admin_logs`：id、admin_id、action、target_type、target_id、detail JSON、created_at。

#### notifications 站内消息

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | BIGINT | 主键 |
| receiver_type | VARCHAR(16) | user / rider / cs / admin |
| receiver_id | BIGINT | 接收者 |
| type / title / content | VARCHAR | 消息内容 |
| related_type / related_id | VARCHAR / BIGINT | 关联订单或工单 |
| read_at | DATETIME | 已读时间 |

索引：`idx_receiver(receiver_type, receiver_id, read_at, created_at)`。

### 5.3 关系概览

```text
users 1─n addresses
users 1─1 riders 1─n rider_certifications
users 1─n orders n─1 riders
orders 1─n order_status_logs
orders 1─n order_tracks
orders 1─n payments 1─n refunds
orders 1─1 rider_incomes
orders 1─1 reviews
orders 1─n tickets
pricing_configs 1─n orders（快照解耦，逻辑关联）
```

---

## 6. LBS 能力设计

### 6.1 距离与计价距离

```ts
// utils/geo.ts
const EARTH_RADIUS_M = 6371000;

export function haversineMeters(a: LngLat, b: LngLat): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h)));
}
```

- 直线距离由 haversine 计算，计费距离 = `ceil(max(1000, 直线距离 × 1.3) / 1000)` 公里。
- 接入腾讯位置服务骑行路径规划后，可替换为真实骑行距离，只需替换 `resolveBillingDistance()`，计价公式不变。

### 6.2 附近订单池查询

骑士请求 `GET /api/rider/orders/pool?lng=&lat=&radius=3000&page=1`。

1. 先按矩形做索引过滤（SQL 可走 `idx_geo`）：

```sql
WHERE status = 'PENDING_ACCEPT'
  AND pickup_lat BETWEEN :lat - :dLat AND :lat + :dLat
  AND pickup_lng BETWEEN :lng - :dLng AND :lng + :dLng
```

其中 `dLat = radius / 111000`，`dLng = radius / (111000 * cos(lat))`。

2. 再在应用层用 haversine 精确过滤并排序，避免 MySQL 空间函数在小数据量下的复杂度。
3. 订单量增长后可切换为 Redis GEO（`GEOADD geo:orders:pending` + `GEOSEARCH`），接口不变。

### 6.3 骑士在线位置

- 骑士开启接单开关时 `GEOADD geo:riders:online lng lat riderId`，关闭时 `ZREM`。
- 用于管理工作台「附近在线骑士数」看板与派单扩展分析，不参与本期抢单逻辑（本期为骑士主动抢单）。

### 6.4 轨迹上报

`POST /api/rider/orders/:id/track`，字段 lng、lat。服务端校验：骑士为该订单归属人、订单状态为已接单/已取件、上报间隔 ≥ 10 秒（防刷）。每单最多保留 240 个点。

---

## 7. 支付抽象层

### 7.1 渠道接口

```ts
export interface PaymentProvider {
  readonly name: 'mock' | 'wechat' | 'alipay' | 'douyin';

  create(input: {
    paymentNo: string;
    orderNo: string;
    amountCents: number;
    description: string;
    openid?: string;
  }): Promise<{
    provider: string;
    payload: Record<string, unknown>; // 小程序端拉起支付所需参数
  }>;

  query(paymentNo: string): Promise<{
    status: 'pending' | 'paid' | 'closed' | 'failed';
    providerTradeNo?: string;
  }>;

  refund(input: {
    refundNo: string;
    paymentNo: string;
    amountCents: number;
    reason: string;
  }): Promise<{ status: 'success' | 'pending' | 'failed'; refundedAt?: Date }>;

  verifyNotify(req: NotifyRequest): Promise<{
    paymentNo: string;
    status: 'paid' | 'failed';
    raw: unknown;
  }>;
}
```

### 7.2 渠道选择

```ts
// modules/payment/provider.factory.ts
export function getProvider(): PaymentProvider {
  return config.payment.provider === 'wechat'
    ? new WechatPayProvider(config.wechatPay)
    : new MockPayProvider();
}
```

- `config.payment.provider` 来自环境变量 `PAYMENT_PROVIDER`，默认 `mock`。
- 业务层只依赖 `PaymentProvider` 接口，切换渠道不改订单、退款、结算逻辑。

### 7.3 模拟渠道流程

```text
用户点击支付
→ POST /api/payments  { orderId, idempotencyKey }
→ 服务端校验：订单归属、状态=待支付、未超时、金额取快照
→ 创建 payments(status=pending, provider=mock)
→ 返回 { paymentNo, amountCents, provider:'mock' }
→ 小程序弹「模拟支付」确认框
→ 用户确认 → POST /api/payments/:paymentNo/mock-confirm
→ 服务端事务：
    1) payments: pending → paid（条件更新，幂等）
    2) orders: 待支付 → 待接单（条件更新）
    3) 写 order_status_logs(operator=system)
    4) 通知附近骑士
→ 返回支付成功
```

关键约束：

- 用户支付金额等于订单总价（`total_cents`），平台服务费不向用户收取、不在支付页面展示；服务费在订单完成结算时从 `total_cents` 中扣除，记入 `rider_income_cents` 与 `platform_fee_cents`。
- `payments.idempotency_key` 唯一索引兜底重复提交。
- 两个状态更新都在同一事务内，任一失败整体回滚。
- `mock-confirm` 必须校验调用者为订单所有者且支付单未支付，防止越权确认。
- 过期支付单由定时任务置为 `closed`，同时关闭订单。

### 7.4 正式渠道预留

`WechatPayProvider` 本期只保留骨架与配置项，下表以微信支付为例说明各渠道需要实现的动作：

| 能力 | 微信支付对应动作 |
| --- | --- |
| create | JSAPI 下单，返回 `prepay_id` 与小程序 `paySign` 参数 |
| verifyNotify | 接收 `/api/payments/wechat/notify`，验签、解密、金额校验 |
| refund | 申请退款 API，异步结果查询 |
| query | 订单查询 API，用于补偿对账 |

对账补偿任务（每 10 分钟）扫描 `pending` 超过 5 分钟的支付单，调用 `query` 纠正状态，避免掉单。

支付宝与抖音支付按同一接口各保留一个 Provider 桩（`AlipayProvider`、`DouyinProvider`），由 `PAYMENT_PROVIDER` 与登录端平台共同决定；本期不实现，但不新增业务分支。

---

## 8. 接口设计

### 8.1 通用约定

- 前缀 `/api`，JSON 交互，统一响应：

```json
{ "code": 0, "message": "ok", "data": {} }
```

错误码：`0` 成功；`4xxxx` 业务错误（如 40010 订单状态不允许）；`5xxxx` 系统错误。

- 鉴权：`Authorization: Bearer <JWT>`，载荷含 `sub`、`role`（user / rider / cs / admin）。
- 写操作支持 `X-Idempotency-Key`，服务端记录 10 分钟。
- 金额字段统一命名为 `xxxCents`。
- 分页统一 `page`、`pageSize`，返回 `{ list, total, page, pageSize }`。

### 8.2 用户端

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | /api/auth/mini-login | `{ platform, code }` 换取登录态，签发 JWT |
| POST | /api/auth/bind-phone | 绑定手机号 |
| GET/POST/PUT/DELETE | /api/addresses | 地址簿增删改查 |
| POST | /api/orders/quote | 试算价格（不落库） |
| POST | /api/orders | 创建订单（服务端重算价格） |
| GET | /api/orders | 我的订单列表（按状态筛选） |
| GET | /api/orders/:id | 订单详情（含费用明细与状态流水） |
| POST | /api/orders/:id/cancel | 取消订单 |
| POST | /api/orders/:id/confirm | 确认收货 |
| POST | /api/orders/:id/appeal | 发起申诉 |
| GET | /api/orders/:id/track | 查看骑士位置与轨迹 |
| POST | /api/reviews | 评价骑士 |
| GET | /api/notifications | 消息列表 / 标记已读 |

### 8.3 骑士端

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | /api/rider/certification | 提交实名认证 |
| GET | /api/rider/profile | 认证状态、评分、进行中订单数、接单资格 |
| PUT | /api/rider/accept-switch | 开启/关闭接单 |
| GET | /api/rider/orders/pool | 附近订单池 |
| POST | /api/rider/orders/:id/grab | 抢单 |
| POST | /api/rider/orders/:id/arrive | 到达取件点 |
| POST | /api/rider/orders/:id/pickup | 确认取件（取件码/照片） |
| POST | /api/rider/orders/:id/deliver | 确认送达（凭证照片） |
| POST | /api/rider/orders/:id/track | 位置上报 |
| POST | /api/rider/orders/:id/cancel | 骑士取消（需原因） |
| GET | /api/rider/incomes | 收益明细 |

### 8.4 支付

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | /api/payments | 创建支付单 |
| POST | /api/payments/:paymentNo/mock-confirm | 模拟支付确认 |
| POST | /api/payments/wechat/notify | 微信支付回调（预留） |
| GET | /api/payments/:paymentNo | 查询支付状态 |

### 8.5 客服与管理员

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | /api/workbench/login | 客服/管理员账号密码登录（小程序工作台入口） |
| GET | /api/cs/todos | 客服待办聚合 |
| GET | /api/cs/orders | 订单检索 |
| GET | /api/cs/orders/:id | 订单全量详情（含流水/支付/轨迹/凭证） |
| POST | /api/cs/orders/:id/force-cancel | 客服强制取消 |
| POST | /api/cs/orders/:id/refund | 发起退款 |
| GET | /api/cs/tickets | 工单/申诉列表 |
| POST | /api/cs/tickets/:id/resolve | 裁定申诉 |
| POST | /api/cs/compensations | 发放补偿券 |
| GET | /api/admin/riders/pending | 待审核认证 |
| POST | /api/admin/riders/:id/review | 审核通过/驳回 |
| PUT | /api/admin/riders/:id/status | 封禁/解封 |
| GET/POST | /api/admin/pricing-configs | 查看/新增计价配置版本 |
| GET | /api/admin/dashboard | 数据看板 |
| GET | /api/admin/logs | 操作日志 |

---

## 9. 状态机与并发控制

### 9.1 状态机实现

```ts
// modules/order/order.state.ts
export const TRANSITIONS: Record<OrderStatus, Partial<Record<OrderStatus, Actor[]>>> = {
  PENDING_PAYMENT: {
    PENDING_ACCEPT: ['system'],          // 支付成功回调
    CANCELLED: ['user', 'system'],        // 主动取消 / 支付超时
  },
  PENDING_ACCEPT: {
    ACCEPTED: ['rider'],
    REFUNDING: ['user', 'cs'],
  },
  ACCEPTED: {
    PICKED_UP: ['rider'],
    PENDING_ACCEPT: ['rider'],            // 骑士取消，回池
    REFUNDING: ['cs'],
  },
  PICKED_UP: {
    DELIVERED: ['rider'],
    ARBITRATING: ['user', 'cs'],
  },
  DELIVERED: {
    COMPLETED: ['user', 'system'],        // 确认 / 24h 自动
    ARBITRATING: ['user', 'cs'],
  },
  ARBITRATING: { COMPLETED: ['cs'], REFUNDING: ['cs'] },
  REFUNDING: { REFUNDED: ['system'], REFUND_FAILED: ['system'] },
  REFUNDED: {}, COMPLETED: {}, CANCELLED: {},
};
```

所有状态变更统一走 `orderService.transition(orderId, to, actor, remark)`：

1. 读取当前状态（`SELECT ... FOR UPDATE`）。
2. 校验 `TRANSITIONS[current][to]` 是否包含当前操作者角色。
3. `UPDATE orders SET status=?, version=version+1 WHERE id=? AND status=? AND version=?`。
4. 影响行数为 0 则抛 `ORDER_STATE_CONFLICT`，由前端提示刷新。
5. 写 `order_status_logs` 并触发通知。

### 9.2 抢单原子性

抢单不依赖分布式锁，使用条件更新即可保证唯一：

```sql
UPDATE orders
   SET rider_id = :riderId,
       status = 'ACCEPTED',
       accepted_at = NOW(),
       version = version + 1
 WHERE id = :orderId
   AND status = 'PENDING_ACCEPT'
   AND rider_id IS NULL
   AND version = :version;
```

同事务内再执行：

```sql
UPDATE riders
   SET active_orders = active_orders + 1
 WHERE id = :riderId
   AND accept_enabled = 1
   AND (banned_until IS NULL OR banned_until < NOW())
   AND active_orders < :maxActive;
```

两条更新影响行数均为 1 才提交；否则回滚并返回「订单已被抢走」或「接单已达上限」。Redis 分布式锁仅作为可选优化，不作为正确性依赖。

### 9.3 支付与退款幂等

- 支付确认：`UPDATE payments SET status='paid' WHERE payment_no=? AND status='pending'`，影响行数为 1 才继续订单流转。
- 退款：`refunds.refund_no` 唯一；退款成功后才将订单置为已退款；重复回调只返回已有结果。
- 骑士收益入账：`rider_incomes.order_id` 唯一索引，重复入账直接跳过。

---

## 10. 定时任务

| 任务 | 频率 | 动作 |
| --- | --- | --- |
| 支付超时关闭 | 每分钟 | 待支付且 `pay_deadline < now` → 关闭支付单 + 订单已取消 |
| 无人接单扩圈 | 每 5 分钟 | 待接单满 15 分钟 → 抢单半径 +1km（上限 10km），记录扩圈次数 |
| 无人接单提醒 | 每 5 分钟 | 待接单满 30 分钟 → 通知用户可选择取消 |
| 取件超时 | 每 10 分钟 | 已接单超 30 分钟未取件 → 提醒骑士；超 60 分钟 → 客服待办 |
| 配送超时 | 每 10 分钟 | 已取件超 90 分钟未送达 → 用户提示 + 客服置顶 |
| 自动确认 | 每 10 分钟 | 已送达满 24 小时且无申诉 → 已完成 + 结算 |
| 支付对账 | 每 10 分钟 | `pending` 超 5 分钟 → 调 `provider.query` 纠正 |
| 工单升级 | 每小时 | 24 小时未首次响应 → 升级管理员 |
| 评价聚合 | 每小时 | 重算骑士最近 100 条评分 |
| 数据清理 | 每日 | 清理 30 天前轨迹点、90 天前消息 |

实现方式：分钟级扫描用 node-cron + 分批查询（每批 200 条，避免长事务）；单笔延时动作（自动确认）用 BullMQ delayed job，以数据库状态为准做二次校验，防止重复执行。

---

## 11. 鉴权与安全

| 风险 | 措施 |
| --- | --- |
| 越权访问订单 | 所有订单读写校验 `user_id` / `rider_id` 归属；客服与管理员走独立路由与角色中间件 |
| 篡改金额 | 价格只由服务端计算并落库；支付、退款金额取自订单快照 |
| 重复提交 | 支付幂等键 + 状态条件更新 + 唯一索引 |
| 恶意抢单刷单 | 抢单接口限流（10 次/分钟/人）、接单上限、取消次数限制、异常行为进客服待办 |
| 敏感信息泄露 | 骑士端手机号脱敏、门牌号模糊；身份证号仅存前 6 后 4；客服/管理员查看完整信息写审计日志 |
| 图片上传 | 限制 5MB、仅 jpg/png、随机文件名、按订单隔离目录 |
| SQL 注入 | 全部走 Sequelize 参数化查询 |
| 接口滥用 | Nginx 限流 + `express-rate-limit`；JWT 有效期 7 天，支持强制失效（token_version） |

隐私边界：用户完整手机号仅客服与管理员可见；骑士仅能通过订单详情页拨号（P1 接入隐私号）。

---

## 12. 配置与环境

`.env.example`：

```ini
NODE_ENV=development
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=errand
DB_USER=errand
DB_PASSWORD=errand_pass
REDIS_URL=redis://127.0.0.1:6379
JWT_SECRET=change_me
WX_APPID=your_appid
WX_SECRET=your_secret
ALIPAY_APPID=
ALIPAY_PRIVATE_KEY_PATH=
DOUYIN_APPID=
DOUYIN_SECRET=

PAYMENT_PROVIDER=mock          # mock | wechat | alipay | douyin
WXPAY_MCHID=
WXPAY_SERIAL_NO=
WXPAY_API_V3_KEY=
WXPAY_PRIVATE_KEY_PATH=

UPLOAD_DIR=./uploads
MAX_ACTIVE_ORDERS=4
```

计价参数不入环境变量，统一存 `pricing_configs`，由管理员维护，避免两处配置冲突。

---

## 13. 部署

```yaml
# docker-compose.yml
services:
  mysql:
    image: mysql:8.0
    environment:
      MYSQL_DATABASE: errand
      MYSQL_USER: errand
      MYSQL_PASSWORD: errand_pass
      MYSQL_ROOT_PASSWORD: root_pass
    ports: ['3306:3306']
    volumes: ['mysql-data:/var/lib/mysql']

  redis:
    image: redis:7-alpine
    ports: ['6379:6379']

  api:
    build: ./server
    env_file: ./server/.env
    depends_on: [mysql, redis]
    ports: ['3000:3000']
    volumes: ['./uploads:/app/uploads']

volumes:
  mysql-data:
```

启动顺序：`docker compose up -d` → `npm run migrate` → `npm run seed`（内置管理员、示例计价配置）→ `npm run dev`。

小程序联调：微信首发使用微信开发者工具并关闭域名校验，`baseURL` 指向本机 `http://127.0.0.1:3000`；真机调试需内网穿透或部署到可访问域名。支付宝/抖音端后续用各自开发者工具打开同一工程编译产物，仅需在 `manifest.json` 配置对应 appid。

---

## 14. 开发阶段划分

| 阶段 | 范围 | 完成标志 |
| --- | --- | --- |
| M1 骨架 | uni-app 四角色分包、平台适配层、数据库迁移、多端登录、地址簿 | 微信小程序可登录并管理地址，角色入口可切换 |
| M2 交易 | 计价引擎、下单、模拟支付、支付超时 | 可下单并支付成功，订单进入待接单 |
| M3 履约 | 认证审核、订单池、抢单、取件、送达、自动确认 | 用户端与骑士端跑通完整配送闭环 |
| M4 异常 | 取消退款、申诉仲裁、客服工作台（小程序端）、消息通知 | 客服可在小程序内处置异常订单并留痕 |
| M5 管理 | 计价配置、骑士审核、看板、操作日志、多端联调测试 | 管理员可在小程序内改参数并验证生效 |

M1–M3 为必修闭环，M4–M5 不可裁剪，否则不满足「四角色 + 虚拟支付闭环」的课程要求；支付宝/抖音端在 M5 后按适配层接入，不进入本期验收；P1 能力不进入本期。
