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
t('初始余额 120', s.currentUser().balance === 120)
t('初始未认证', s.isCertified() === false)
t('未认证不能发布', s.createTask({pickupPoint:'A',code:'1',dorm:'4',count:1,rewardPoint:10,hours:4},'k0').code !== 0)
t('未认证不能接单', s.acceptTask(s.listTasks()[0].taskNo).code !== 0)
t('学号格式校验', s.certify('abc').code !== 0)
t('认证成功', s.certify('20240012').code === 0 && s.isCertified() === true)

const first = s.listTasks()[0]
t('接单成功', s.acceptTask(first.taskNo).code === 0)
t('重复接单被拒', s.acceptTask(first.taskNo).code !== 0)
t('确认后排他', s.confirmTask(first.taskNo).code === 0)
t('确认后余额 130', s.currentUser().balance === 130)
t('已完成的任务不在集市', !s.listTasks().some(x => x.taskNo === first.taskNo))

const r1 = s.createTask({pickupPoint:'驿站',code:'2-1',dorm:'4号楼',count:1,rewardPoint:10,hours:4},'k1')
t('发布成功', r1.code === 0)
t('发布后余额 120/冻结 10', s.currentUser().balance === 120 && s.currentUser().frozen === 10)
t('幂等键生效', s.createTask({pickupPoint:'x',code:'x',dorm:'x',count:1,rewardPoint:10,hours:4},'k1').code !== 0)
t('不能接自己的任务', s.acceptTask(r1.data.taskNo).code !== 0)
t('积分不足被拒', s.createTask({pickupPoint:'x',code:'x',dorm:'x',count:1,rewardPoint:999,hours:4},'k2').code !== 0)
t('取消并解冻', s.cancelTask(r1.data.taskNo).code === 0 && s.currentUser().frozen === 0 && s.currentUser().balance === 130)
t('对账通过', s.reconcile().ok === true)

console.log(`\n  逻辑用例: ${pass} 通过 / ${fail} 失败`)
process.exit(fail ? 1 : 0)
