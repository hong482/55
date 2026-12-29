# M3 实施任务清单

| ID | 任务 | 依赖 | 验收 |
| --- | --- | --- | --- |
| [x] m3-db | 5 个迁移（riders、rider_certifications、order_tracks、rider_incomes、orders 增列）+ 4 个模型 + Order 字段 + models/index 关联；执行 migrate | 无 | `npm run migrate` 成功，表结构符合 spec §2 |
| [x] m3-rider | rider 模块：认证提交/profile/接单开关/位置上报/订单池/抢单/到达/取件/送达/取消/轨迹/收益；`utils/mask.ts`、`config/dispatch.ts` | m3-db | 接口可按 spec §3.5 调用，资格与半径校验生效 |
| [x] m3-order | 扩展订单状态常量、`applyPaymentSuccess` 写 poolAt/半径；新增确认收货、自动完成、收益入账、轨迹查询；详情补骑士信息 | m3-db | 用户可确认收货，收益幂等入账 |
| [x] m3-jobs | dispatch 服务（扩圈、轨迹清理）+ 定时任务注册 | m3-order | 5 分钟扩圈/10 分钟自动完成/每日清理已启动 |
| [x] m3-admin | 管理员待审列表与审核接口 | m3-rider | 审核通过/驳回更新 riders.cert_status |
| [x] m3-upload | multer 上传接口 + 静态托管 + 依赖安装 | 无 | jpg 上传成功、txt/超 5MB 被拒 |
| [x] m3-client-rider | 骑士端 6 页面 + `api/rider.ts` + `api/upload.ts` | m3-rider、m3-upload | 认证→开关→抢单→取件→送达可操作，15 秒位置上报 |
| [x] m3-client-user | 用户订单详情骑士卡片、凭证展示、确认收货、状态轮询扩展 | m3-order | 用户可确认收货并看到骑士信息 |
| [x] m3-client-admin | 管理端审核页与入口、`api/admin.ts` | m3-admin | 管理员在小程序内审核认证 |
| [x] m3-verify | type-check、后端 build、小程序 build、m3-e2e 全流程与边界用例；删除临时脚本 | 全部 | spec §6 全部通过并汇报 |

## 执行顺序

1. m3-db → 2. m3-rider（含 utils/config）→ 3. m3-order → 4. m3-jobs → 5. m3-admin → 6. m3-upload
→ 7. m3-client-rider → 8. m3-client-user → 9. m3-client-admin → 10. m3-verify

## 备注

- 每完成一项用 TodoWrite 标记，前端每阶段跑 `npm run type-check`。
- 迁移与种子文件统一 `.cjs`。
- 临时验证脚本放在 `server/scripts/`，验证结束后删除。
- 不改动 M1/M2 已有接口契约；仅新增字段与路由。
