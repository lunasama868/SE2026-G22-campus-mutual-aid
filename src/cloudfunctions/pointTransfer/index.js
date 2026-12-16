// 云函数：积分两段式划转（freeze / transfer / unfreeze）
// 与 src/miniprogram/utils/store.js 中的实现一一对应，可用本地 mock 先验证逻辑
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const { action, amount, orderNo, idemKey } = event

  if (!idemKey) return { code: 1, message: '缺少幂等键' }
  if (!amount || amount <= 0) return { code: 1, message: '积分数额非法' }

  const flows = db.collection('point_flow')
  const dup = await flows.where({ idemKey }).get()
  if (dup.data.length > 0) {
    return { code: 0, message: '重复请求，直接返回首次结果', data: dup.data[0] }
  }

  const users = db.collection('user')
  const userRes = await users.where({ openid: OPENID }).get()
  if (userRes.data.length === 0) return { code: 1, message: '用户不存在' }
  const user = userRes.data[0]

  if (action === 'freeze') {
    if (user.balance < amount) return { code: 1, message: '积分不足' }
  }

  // TODO: 此处应包在 db.startTransaction 事务中，详见详细设计报告 4.1 节 PDL
  let delta = 0
  if (action === 'freeze') delta = -amount
  if (action === 'unfreeze' || action === 'transfer') delta = 0

  await flows.add({
    data: {
      userId: OPENID, orderNo: orderNo || '',
      type: action.toUpperCase(), delta,
      balanceAfter: user.balance + delta,
      idemKey, createdAt: Date.now()
    }
  })

  return { code: 0, data: { balance: user.balance + delta } }
}
