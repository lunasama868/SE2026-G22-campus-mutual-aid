# src —— 小程序源码

## 目录

```
project.config.json        小程序工程配置（miniprogramRoot = miniprogram/）
miniprogram/               小程序前端
  app.js / app.json / app.wxss
  pages/index              任务集市（列表、倒计时、发布入口）
  pages/publish            发布代取任务（表单校验 + 冻结积分）
  pages/detail             任务详情（接单 / 确认收货 / 取消）
  pages/orders             我的订单（我发布的 / 我接的）
  pages/mine               我的（积分余额、流水、对账、信用分）
  utils/store.js           本地数据层（mock），实现两段式积分账本
cloudfunctions/            云函数（骨架，待接入云环境）
  login                    微信登录
  pointTransfer            积分冻结 / 划转 / 解冻
```

## 如何运行

1. 用**微信开发者工具**打开 `src/` 目录（选择「小程序」类型，AppID 用测试号即可）。
2. 不配置云开发也能跑：`utils/store.js` 用 `wx.setStorageSync` 在本机模拟数据与积分账本。
3. 主链路可完整走通：**发布任务（冻结 10 分）→ 任务集市出现 → 接单 → 确认收货 → 积分解冻**。

## 已实现的两段式积分流转

| 动作 | 账户变化 | 流水类型 |
| --- | --- | --- |
| 发布任务 | balance −N，frozen +N | FREEZE |
| 接单 | — | — |
| 确认收货（发布者侧） | frozen −N，划转金额记入流水 amount | TRANSFER |
| 确认收货（跑腿方侧，演示模拟） | balance +N | EARN |
| 取消任务 | frozen −N，balance +N | UNFREEZE |
| 标记跑腿方违约 | frozen −N，balance +N，违约计入信用分 | UNFREEZE |

幂等：每次发布带入 `freeze:<taskNo>` 幂等键，同一次提交重试复用同一键，重复提交直接返回首次结果。

## 待接入云开发的部分

- `cloudfunctions/pointTransfer` 已用 `db.startTransaction` 事务完成扣减与写流水（freeze / unfreeze / transfer），上云时建议给 `point_flow.idemKey` 建唯一索引。
- 页面里的 `store.*` 调用可直接替换为 `wx.cloud.callFunction`，接口签名保持一致。
