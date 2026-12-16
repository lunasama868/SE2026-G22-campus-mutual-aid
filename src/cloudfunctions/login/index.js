// 云函数：微信登录
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext()
  const users = db.collection('user')
  const found = await users.where({ openid: OPENID }).get()
  if (found.data.length === 0) {
    await users.add({
      data: {
        openid: OPENID,
        nickname: '新同学',
        creditScore: 60,
        balance: 0,
        frozen: 0,
        certified: false,
        createdAt: Date.now()
      }
    })
    return { code: 0, data: { openid: OPENID, isNew: true } }
  }
  return { code: 0, data: { openid: OPENID, isNew: false } }
}
