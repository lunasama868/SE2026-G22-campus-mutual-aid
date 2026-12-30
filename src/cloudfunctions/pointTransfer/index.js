// 云函数：积分两段式划转（freeze / transfer / unfreeze）
// 与 miniprogram/utils/store.js 中的实现一一对应，可用本地 mock 先验证逻辑
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// 幂等预检查放在事务外，事务内按 idemKey 唯一索引兜底（详见详细设计报告 4.1 节 PDL）
exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const { action, amount, orderNo, idemKey, toOpenid } = event

  if (!idemKey) return { code: 1, message: '缺少幂等键' }
  const amt = Number(amount)
  if (!amt || amt <= 0) return { code: 1, message: '积分数额非法' }
  if (!['freeze', 'unfreeze', 'transfer'].includes(action)) return { code: 1, message: '未知操作类型' }

  const flows = db.collection('point_flow')
  const dup = await flows.where({ idemKey }).get()
  if (dup.data.length > 0) {
    return { code: 0, message: '重复请求，直接返回首次结果', data: dup.data[0] }
  }

  const transaction = await db.startTransaction()
  try {
    // 1. 读取当前用户（事务内读快照，避免并发覆盖）
    const userRes = await transaction.collection('user').where({ openid: OPENID }).get()
    if (userRes.data.length === 0) throw new Error('用户不存在')
    const user = userRes.data[0]
    const uid = user._id
    const balance = Number(user.balance || 0)
    const frozen = Number(user.frozen || 0)

    // 2. 按操作类型更新余额 / 冻结额
    let delta = 0
    let balanceAfter = balance
    if (action === 'freeze') {
      if (balance < amt) throw new Error('积分不足')
      delta = -amt
      balanceAfter = balance - amt
      await transaction.collection('user').doc(uid).update({
        data: { balance: balanceAfter, frozen: frozen + amt }
      })
    } else if (action === 'unfreeze') {
      if (frozen < amt) throw new Error('冻结积分不足')
      delta = amt
      balanceAfter = balance + amt
      await transaction.collection('user').doc(uid).update({
        data: { balance: balanceAfter, frozen: frozen - amt }
      })
    } else if (action === 'transfer') {
      // 划转：发布者解冻，跑腿方入账（余额净变化为 0，故 delta=0，真实金额记 amount）
      if (frozen < amt) throw new Error('冻结积分不足')
      await transaction.collection('user').doc(uid).update({
        data: { frozen: frozen - amt }
      })
      if (toOpenid) {
        const toRes = await transaction.collection('user').where({ openid: toOpenid }).get()
        if (toRes.data.length === 0) throw new Error('收款用户不存在')
        await transaction.collection('user').doc(toRes.data[0]._id).update({
          data: { balance: Number(toRes.data[0].balance || 0) + amt }
        })
      }
    }

    // 3. 写流水（幂等键建议在数据库建唯一索引）
    const flow = {
      userId: OPENID, orderNo: orderNo || '',
      type: action.toUpperCase(), delta, amount: amt,
      balanceAfter, toOpenid: toOpenid || '',
      idemKey, createdAt: Date.now()
    }
    const addRes = await transaction.collection('point_flow').add({ data: flow })

    await transaction.commit()
    return { code: 0, data: { flowNo: addRes._id, balanceAfter, delta, amount: amt } }
  } catch (e) {
    await transaction.rollback()
    return { code: 1, message: e.message || '事务执行失败' }
  }
}
