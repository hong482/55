# 同城跑腿小程序（课程实验项目）

一个可演示、业务闭环完整的同城跑腿平台：用户下单 → 骑士抢单配送 → 客服/管理员后台管控。

- 前端：uni-app + Vue 3 + TypeScript（一套代码，微信小程序首发，也可编译为 H5）
- 后端：Node.js + Express + TypeScript + Sequelize + MySQL
- 四类角色（用户 / 骑士 / 客服 / 管理员）全部在小程序内实现，无需另开 PC 后台

## 功能概览

| 角色 | 主要能力 |
| --- | --- |
| 用户（C 端） | 微信授权登录、地址簿、实时计价下单、模拟支付、订单跟踪、取消退款、评价、申诉 |
| 骑士 | 实名认证提交、附近订单池抢单、取件/送达确认、收入明细 |
| 客服 | 工单处理、订单查询、仲裁与补偿 |
| 管理员 | 计价参数配置、骑士资格审核、订单监控、违规处罚 |

订单状态在四方之间保持唯一且一致，配合状态日志、轨迹上报、超时任务（node-cron）完成「下单 → 支付 → 抢单 → 取件 → 送达 → 结算 → 评价」闭环。

## 目录结构

```
.
├─ client/                 # uni-app 前端（小程序 + H5）
│  ├─ src/pages/           # 公共页面（首页、登录）
│  ├─ src/packages/
│  │  ├─ user/             # 用户端页面
│  │  ├─ rider/            # 骑士端页面
│  │  ├─ cs/               # 客服工作台页面
│  │  └─ admin/            # 管理员工作台页面
│  ├─ src/api/             # 接口封装
│  └─ src/store/           # 状态管理
├─ server/                 # Express 后端
│  ├─ src/modules/         # 按业务模块划分（order / dispatch / payment / pricing ...）
│  ├─ src/models/          # Sequelize 模型
│  ├─ migrations/          # 数据库迁移（23 个）
│  ├─ seeders/             # 初始数据（工作台账号、计价配置）
│  └─ scripts/init-db.sql  # 本地建库建账号脚本
└─ docs/
   ├─ prd.md               # 产品需求文档
   └─ system-design.md     # 系统设计文档（架构、状态机、接口约定）
```

## 运行方式

### 1. 准备数据库（MySQL 8.0）

```bash
mysql -uroot -p < server/scripts/init-db.sql   # 建库 errand + 账号 errand/errand_pass
```

### 2. 启动后端

```bash
cd server
copy .env.example .env      # 按本机情况修改数据库连接
npm install
npm run migrate             # 建表
npm run seed                # 初始化工作台账号与计价配置
npm run dev                 # 默认 http://localhost:3000
```

### 3. 启动前端

```bash
cd client
npm install
npm run dev:h5              # 浏览器预览（H5）
npm run dev:mp-weixin       # 生成小程序包，用微信开发者工具导入 client/dist/dev/mp-weixin
```

前端接口地址在 `client/.env` 中通过 `VITE_API_BASE_URL` 配置，默认 `http://127.0.0.1:3000`。

### 4. 演示账号

| 角色 | 账号 | 密码 | 入口 |
| --- | --- | --- | --- |
| 管理员 | admin | admin123 | 小程序内管理员工作台 |
| 客服 | cs | cs123456 | 小程序内客服工作台 |
| 用户 / 骑士 | 手机号（首次登录自动注册） | 自定义 | 用户端 / 骑士端 |

## 相关文档

| 文件 | 内容 |
| --- | --- |
| [docs/prd.md](docs/prd.md) | 产品需求文档（角色、业务闭环、范围） |
| [docs/system-design.md](docs/system-design.md) | 系统设计文档（架构、数据模型、订单状态机、接口约定） |
| docs/specs/ | 各里程碑（履约 / 异常 / 管理）的规格与任务清单 |
| 实验报告-校园跑腿小程序前端.docx | 前端实验报告 |
| 实验报告-校园跑腿小程序服务端部署与联调.docx | 服务端部署与联调实验报告 |
| 校园跑腿小程序项目汇报.pptx | 项目汇报 PPT |

## 说明

- 支付为课程要求的**虚拟支付**（模拟支付弹窗），未接入真实支付渠道，接口按可切换方式设计。
- 上传的图片等运行期文件存放于 `server/uploads/`，不纳入版本管理。
- 环境变量文件 `server/.env` 含本地数据库密码，已被 `.gitignore` 排除，请按 `.env.example` 自行创建。
