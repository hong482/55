# M5 实施任务清单

| ID | 任务 | 依赖 | 验收 |
| --- | --- | --- | --- |
| [x] m5-db | 迁移 18–21（compensations、orders 增列、rider_violations、pricing_configs 版本列）+ 模型与关联；执行 migrate | 无 | 表结构与 spec §2 一致 |
| [x] m5-pricing | 计价版本：`getRuntimeRules` 缓存、管理员列表/新增版本接口、字段校验与差异校验、旧版本失效、操作日志；抢单半径/最低评分接入 | m5-db | spec §3、§7.3 通过 |
| [x] m5-coupon | 补偿券：发放限额、用户查询、报价/下单抵扣、券状态条件更新、取消与退款返还、DTO 扩展 | m5-db | 一单一券、金额口径正确 |
| [x] m5-violation | 违规：骑士取消与用户取件前取消自动记录、管理员列表/详情/警告/封禁/解封、操作日志 | m5-db | spec §5 通过 |
| [x] m5-dashboard | 看板接口：指标、状态分布、评分分布、7 日趋势、待办聚合 | m5-pricing、m5-violation | 字段与口径符合 spec §6 |
| [x] m5-cs-integration | 客服：发放补偿券接口、工单裁定补偿券、订单详情增加券与违规摘要 | m5-coupon、m5-violation | 客服可发放与裁定 |
| [x] m5-jobs | `jobs/opsJobs.ts` 补偿券过期任务并在 `server.ts` 注册 | m5-coupon | 过期券转 expired |
| [x] m5-user-ui | 用户补偿券页、下单页券选择与优惠行、订单详情金额与券信息、`api/coupon.ts` | m5-coupon | 用户可查看并抵扣 |
| [x] m5-admin-ui | 管理首页入口与待办、数据看板、计价配置、骑士列表/详情页、`api/admin.ts`、`pages.json` | m5-pricing、m5-dashboard、m5-violation | 管理员可在小程序内改价与处罚 |
| [x] m5-cs-ui | 客服订单详情发放券与违规展示、工单详情补偿券裁定、`api/cs.ts` | m5-cs-integration | 客服工作台闭环 |
| [x] m5-verify | 后端 build、前端 type-check、mp-weixin build、m5-e2e 全流程与边界；删除临时脚本 | 全部 | spec §12 全部通过 |

## 执行顺序

1. m5-db → 2. m5-pricing → 3. m5-coupon → 4. m5-violation → 5. m5-dashboard
→ 6. m5-cs-integration → 7. m5-jobs → 8. m5-user-ui → 9. m5-admin-ui → 10. m5-cs-ui → 11. m5-verify

## 备注

- 迁移与种子统一 `.cjs`，编号从 18 开始。
- 每完成一项用 TodoWrite 标记；前端阶段跑 `npm run type-check`。
- 临时脚本放 `server/scripts/`，验证后删除。
- 新增错误码从 40056 起，40905/40906 为并发冲突。
- 不修改 M1–M4 已通过的接口契约，仅新增字段、参数与路由。
- 计价配置只新增版本，禁止原地更新；所有历史订单依赖 `pricingSnapshot`。
