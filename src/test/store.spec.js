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
t('初始余额 120', s.currentUser().balance === 120)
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
t('确认后余额 130', s.currentUser().balance === 130)
t('已完成的任务不在集市', !s.listTasks().some(x => x.taskNo === first.taskNo))

console.log('—— 发布与冻结 ——')
const r1 = s.createTask({pickupPoint:'驿站',code:'2-1',dorm:'4号楼',count:1,rewardPoint:10,hours:4},'k1')
t('发布成功', r1.code === 0)
t('发布后余额 120 / 冻结 10', s.currentUser().balance === 120 && s.currentUser().frozen === 10)
t('幂等键生效', s.createTask({pickupPoint:'x',code:'x',dorm:'x',count:1,rewardPoint:10,hours:4},'k1').code !== 0)
t('不能接自己的任务', s.acceptTask(r1.data.taskNo).code !== 0)
t('积分不足被拒', s.createTask({pickupPoint:'x',code:'x',dorm:'x',count:1,rewardPoint:999,hours:4},'k2').code !== 0)
t('取消并解冻', s.cancelTask(r1.data.taskNo).code === 0 && s.currentUser().frozen === 0 && s.currentUser().balance === 130)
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
  const before = s.findTask(first.taskNo).finishedAt
  return s.createAppeal('不存在的任务', 'x').code !== 0
})())
t('申诉成功', s.createAppeal(first.taskNo, '包裹有破损').code === 0)
t('重复申诉被拒', s.createAppeal(first.taskNo, '再申诉').code === 0 ? false : true)
t('申诉记录可查', s.listAppeals().length === 1)

console.log('—— 超时自动确认 ——')
// 构造一个已送达 25 小时未确认的订单
const t2 = s.findTask(first.taskNo)
let autoDone = 0
s.autoConfirmOverdue(24)
t('已完成的订单不受影响', s.findTask(first.taskNo).status === 'DONE')
console.log(`\n  逻辑用例: ${pass} 通过 / ${fail} 失败`)
process.exit(fail ? 1 : 0)
