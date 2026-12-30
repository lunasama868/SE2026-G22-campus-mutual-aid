// 本地逻辑测试：不依赖微信运行时
const mem = {}
global.wx = {
  getStorageSync: k => mem[k],
  setStorageSync: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)) },
  removeStorageSync: k => { delete mem[k] }
}
const s = require('../miniprogram/utils/store.js')
let pass = 0, fail = 0
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS', name) }
  else { fail++; console.log('  FAIL', name, extra || '') }
}

s.init(true)
console.log('—— 认证与准入 ——')
t('初始余额 10', s.currentUser().balance === 10)
t('初始信用分与公式基准一致（60）', s.currentUser().creditScore === 60)
t('初始未认证', s.isCertified() === false)
t('未认证不能发布', s.createTask({pickupPoint:'A',code:'1',dorm:'4',count:1,rewardPoint:10,hours:4},'k0').code !== 0)
t('未认证不能接单', s.acceptTask(s.listTasks()[0].taskNo).code !== 0)
t('学号格式校验', s.certify('abc').code !== 0)
t('认证成功', s.certify('20240012').code === 0 && s.isCertified() === true)

console.log('—— 履约全链路 ——')
const first = s.listTasks()[0]
t('接单成功', s.acceptTask(first.taskNo).code === 0)
t('重复接单被拒', s.acceptTask(first.taskNo).code !== 0)
t('未上传凭证不能确认', s.confirmTask(first.taskNo).code !== 0)
t('上传凭证', s.uploadProof(first.taskNo, '/tmp/proof.png').code === 0)
t('状态转为取件中', s.findTask(first.taskNo).status === 'PICKING')
t('未送达不能确认', s.confirmTask(first.taskNo).code !== 0)
t('送达', s.deliverTask(first.taskNo).code === 0)
t('状态转为待确认', s.findTask(first.taskNo).status === 'CONFIRMING')
t('确认成功', s.confirmTask(first.taskNo).code === 0)
t('状态转为已完成', s.findTask(first.taskNo).status === 'DONE')
t('确认后余额 20', s.currentUser().balance === 20)
t('已完成的任务不在集市', !s.listTasks().some(x => x.taskNo === first.taskNo))

console.log('—— 发布与冻结 ——')
const r1 = s.createTask({pickupPoint:'驿站',code:'2-1',dorm:'4号楼',count:1,rewardPoint:10,hours:4},'k1')
t('发布成功', r1.code === 0)
t('发布后余额 10 / 冻结 10', s.currentUser().balance === 10 && s.currentUser().frozen === 10)
t('幂等键生效（重复提交返回首次结果）', (() => {
  const dup = s.createTask({pickupPoint:'x',code:'x',dorm:'x',count:1,rewardPoint:10,hours:4},'k1')
  return dup.code === 0 && dup.data && dup.data.taskNo === r1.data.taskNo
})())
t('不能接自己的任务', s.acceptTask(r1.data.taskNo).code !== 0)
t('积分不足被拒', s.createTask({pickupPoint:'x',code:'x',dorm:'x',count:1,rewardPoint:999,hours:4},'k2').code !== 0)
t('取消并解冻', s.cancelTask(r1.data.taskNo).code === 0 && s.currentUser().frozen === 0 && s.currentUser().balance === 20)
t('对账通过', s.reconcile().ok === true)

console.log('—— 评价与信用分 ——')
t('非法星级被拒', s.evaluateTask(first.taskNo, 9, '').code !== 0)
t('评价成功', s.evaluateTask(first.taskNo, 4, '很快，谢谢').code === 0)
t('重复评价被拒', s.evaluateTask(first.taskNo, 5, '').code !== 0)
t('评价记录可查', s.listEvals(first.taskNo).length === 1)
const credit = s.calcCredit()
t('信用分可计算', typeof credit === 'number' && credit >= 0 && credit <= 100, 'got ' + credit)

console.log('—— 消息中心 ——')
const noticeCount = s.listNotices().length
t('接单/送达/确认都会产生消息', noticeCount > 0, 'got ' + noticeCount)
t('有未读消息', s.unreadCount() > 0)
s.markAllRead()
t('全部已读后未读为 0', s.unreadCount() === 0)

console.log('—— 申诉 ——')
t('非法理由被拒', s.createAppeal(first.taskNo, '   ').code !== 0)
t('超过 48 小时被拒（模拟）', (() => {
  // 临时把订单完成时间改到 49 小时前，验证 48 小时申诉期边界
  const target = s.findTask(first.taskNo)
  const before = target.finishedAt
  target.finishedAt = Date.now() - 49 * 3600 * 1000
  const r = s.createAppeal(first.taskNo, '包裹有破损')
  target.finishedAt = before
  return r.code !== 0
})())
t('申诉成功', s.createAppeal(first.taskNo, '包裹有破损').code === 0)
t('重复申诉被拒', s.createAppeal(first.taskNo, '再申诉').code !== 0)
t('申诉记录可查', s.listAppeals().length === 1)

console.log('—— 违约标记 ——')
const r2 = s.createTask({pickupPoint:'驿站',code:'2-2',dorm:'5号楼',count:1,rewardPoint:5,hours:4},'k3')
t('发布任务2成功', r2.code === 0)
// 单用户 mock 无法自己接自己的单：直接改本地存储模拟「已被他人接单」
const rawState = wx.getStorageSync('campus_mutual_aid_state')
const beTask = rawState.tasks.find(x => x.taskNo === r2.data.taskNo)
beTask.runnerId = 'other-user'
beTask.runnerName = '李同学'
beTask.status = 'ACCEPTED'
s.init(true)
t('违约标记成功', s.breachTask(r2.data.taskNo).code === 0)
t('违约后订单取消且解冻', s.findTask(r2.data.taskNo).status === 'CANCELLED' && s.currentUser().frozen === 0)
t('违约后余额恢复', s.currentUser().balance === 20)
t('违约后对账仍通过', s.reconcile().ok === true)

console.log('—— 超时自动确认 ——')
s.autoConfirmOverdue(24)
t('已完成的订单不受影响', s.findTask(first.taskNo).status === 'DONE')

console.log(`\n  逻辑用例: ${pass} 通过 / ${fail} 失败`)
process.exit(fail ? 1 : 0)
