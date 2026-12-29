# M4 实施任务清单

| ID | 任务 | 依赖 | 验收 |
| --- | --- | --- | --- |
| [x] m4-db | 迁移 13–17（refunds、reviews、tickets、workbench_logs、rider_incomes 增列）+ 4 个模型 + 关联；执行 migrate | 无 | 表结构与 spec §2 一致 |
| [x] m4-refund | refund 服务：全额退款、幂等、退款单 DTO；支付单查询；用户取消已支付订单扩展 | m4-db | 退款单唯一、订单置 REFUNDED |
| [x] m4-review | review 服务与路由：提交/查询、7 天与状态校验、评分聚合、差评工单 | m4-db | 评分与 rating_count 正确 |
| [x] m4-ticket | ticket 服务：申诉创建、客服介入、列表/详情、裁定退款或驳回、收益冻结/恢复 | m4-refund、m4-review | 仲裁状态与收益状态联动 |
| [x] m4-cs | cs 模块：待办聚合、订单检索、全量详情、强制取消、发起退款、工单接口、操作日志 | m4-ticket | 客服动作留痕、权限正确 |
| [x] m4-jobs | exceptionJobs：24h 申诉升级、每小时评分重算；server 启动注册 | m4-ticket | 工单可升级为 escalated |
| [x] m4-user-ui | 用户订单详情退款/评价/申诉入口与状态；评价页、申诉页；订单列表状态 | m4-review、m4-ticket | 用户可评价与申诉 |
| [x] m4-cs-ui | 客服工作台首页待办、订单检索、订单详情、工单列表、工单详情；`api/cs.ts`、`api/review.ts`、`utils/order.ts` | m4-cs | 客服可在小程序内处置异常 |
| [x] m4-verify | 后端 build、前端 type-check、mp-weixin build、m4-e2e 全流程与边界；删除临时脚本 | 全部 | spec §9 全部通过 |

## 执行顺序

1. m4-db → 2. m4-refund → 3. m4-review → 4. m4-ticket → 5. m4-cs → 6. m4-jobs
→ 7. m4-user-ui → 8. m4-cs-ui → 9. m4-verify

## 备注

- 迁移与种子统一 `.cjs`，编号从 13 开始。
- 每完成一项用 TodoWrite 标记；前端阶段跑 `npm run type-check`。
- 临时脚本放 `server/scripts/`，验证后删除。
- 不改动 M1–M3 已通过的接口契约，仅新增字段、状态与路由。
