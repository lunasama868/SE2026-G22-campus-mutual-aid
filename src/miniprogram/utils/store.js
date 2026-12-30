/**
 * 本地数据层（mock）：完整实现积分账本的两段式流转
 * 后续只需把同名函数替换为云函数调用即可，页面不用改。
 */
const KEY = 'campus_mutual_aid_state'
const DAY = 24 * 60 * 60 * 1000

const DEFAULT_USER = {
  openid: 'demo-openid',
  nickname: '罗嘉昊',
  // 与 calcCredit 的 60 分基准保持一致，避免第一次评价后分数被重置
  creditScore: 60,
  balance: 10,
  frozen: 0,
  certified: false,
  studentNo: ''
}

function seedTasks() {
  const now = Date.now()
  return [
    {
      taskNo: 'T1001', type: 'express', publisherId: 'u2', publisherName: '王同学',
      pickupPoint: '菜鸟驿站 3 号柜', code: '8-2-1234', count: 1,
      dorm: '4 号楼', rewardPoint: 10, status: 'PENDING',
      deadline: now + 4 * 3600 * 1000, seed: true, hours: 4
    },

  ]
}

let state = null

function load() {
  const raw = wx.getStorageSync(KEY)
  if (raw && raw.user) return raw
  return { user: JSON.parse(JSON.stringify(DEFAULT_USER)), tasks: seedTasks(), flows: [], notices: [], appeals: [], initialBalance: DEFAULT_USER.balance }
}

function save() {
  wx.setStorageSync(KEY, state)
}

function init(force) {
  state = force ? null : load()
  if (!state) state = load()
  if (!state.tasks.length) {
    state.tasks = seedTasks()
  }
  // 演示任务：过期后自动续期，避免集市变空（hours=0 的是故意保留的过期样本）
  let renewed = false
  const now = Date.now()
  state.tasks.forEach(t => {
    if (t.seed && t.hours > 0 && t.status === 'PENDING' && t.deadline <= now) {
      t.deadline = now + t.hours * 3600 * 1000
      renewed = true
    }
  })
  if (renewed) console.log('[store] 演示任务已续期')
  save()
}

function ensure() {
  if (!state) init()
  return state
}

function currentUser() { return ensure().user }

/** 修改昵称 */
function updateNickname(name) {
  const s = ensure()
  const n = String(name || '').trim()
  if (!n) return { code: 1, message: '昵称不能为空' }
  if (n.length > 12) return { code: 1, message: '昵称不超过 12 个字' }
  s.user.nickname = n
  save()
  return { code: 0 }
}

/** 实名认证：提交学号即通过（演示环境，实际由管理员审核） */
function certify(studentNo) {
  const s = ensure()
  const no = String(studentNo || '').trim()
  if (!/^\d{6,14}$/.test(no)) return { code: 1, message: '学号应为 6–14 位数字' }
  s.user.studentNo = no
  s.user.certified = true
  save()
  return { code: 0, data: { studentNo: no } }
}

function isCertified() { return !!ensure().user.certified }

function listTasks() {
  const now = Date.now()
  return ensure().tasks.filter(t => t.status === 'PENDING' && t.deadline > now)
}

function myPublished() {
  const me = currentUser().openid
  return ensure().tasks.filter(t => t.publisherId === me)
}

function myAccepted() {
  const me = currentUser().openid
  return ensure().tasks.filter(t => t.runnerId === me)
}

function findTask(taskNo) {
  return ensure().tasks.find(t => t.taskNo === taskNo)
}

function pushFlow(type, delta, balanceAfter, orderNo, idemKey, extra) {
  const s = ensure()
  if (idemKey && s.flows.some(f => f.idemKey === idemKey)) return false
  s.flows.unshift(Object.assign({
    flowNo: 'FL' + Date.now() + Math.floor(Math.random() * 900 + 100),
    userId: s.user.openid, orderNo: orderNo || '',
    type, delta, balanceAfter, idemKey,
    createdAt: Date.now()
  }, extra || {}))
  return true
}

/** 发布任务：冻结积分（两段式第一步） */
function createTask(form, idemKey) {
  const s = ensure()
  // 幂等：重复提交直接返回首次结果（与 README 语义一致）
  if (idemKey) {
    const hit = s.flows.find(f => f.idemKey === idemKey)
    if (hit) {
      const first = hit.orderNo && s.tasks.find(t => t.taskNo === hit.orderNo)
      return { code: 0, message: '重复请求，直接返回首次结果', data: first || null }
    }
  }
  if (!s.user.certified) return { code: 1, message: '请先完成实名认证' }
  const reward = Number(form.rewardPoint)
  if (!reward || reward <= 0) return { code: 1, message: '酬劳积分必须大于 0' }
  if (s.user.balance < reward) return { code: 1, message: '积分不足，还差 ' + (reward - s.user.balance) + ' 分' }

  s.user.balance -= reward
  s.user.frozen += reward
  const taskNo = 'T' + Date.now()
  const task = {
    taskNo, type: 'express',
    publisherId: s.user.openid, publisherName: s.user.nickname,
    pickupPoint: form.pickupPoint, code: form.code, count: Number(form.count) || 1,
    dorm: form.dorm, rewardPoint: reward, status: 'PENDING',
    imgs: (form.images || []).slice(0, 3),
    deadline: Date.now() + (Number(form.hours) || 4) * 3600 * 1000
  }
  s.tasks.unshift(task)
  pushFlow('FREEZE', -reward, s.user.balance, taskNo, idemKey || ('freeze:' + taskNo))
  save()
  return { code: 0, data: task }
}

/** 上传取件凭证（跑腿方） */
function uploadProof(taskNo, url) {
  const s = ensure()
  const t = findTask(taskNo)
  if (!t) return { code: 1, message: '任务不存在' }
  if (t.runnerId !== s.user.openid) return { code: 1, message: '只有跑腿方可以上传凭证' }
  if (t.status !== 'ACCEPTED') return { code: 1, message: '当前状态不可上传凭证' }
  if (!url) return { code: 1, message: '请先选择图片' }
  t.proofUrl = url
  t.status = 'PICKING'
  save()
  return { code: 0, data: t }
}

/** 送达（跑腿方） */
function deliverTask(taskNo) {
  const s = ensure()
  const t = findTask(taskNo)
  if (!t) return { code: 1, message: '任务不存在' }
  if (t.runnerId !== s.user.openid) return { code: 1, message: '只有跑腿方可以送达' }
  if (t.status !== 'PICKING') return { code: 1, message: '请先上传取件凭证' }
  t.status = 'CONFIRMING'
  t.deliveredAt = Date.now()
  notify('order', '已送达', '等待需求方确认收货', taskNo)
  save()
  return { code: 0, data: t }
}

/** 评价（订单完成后，双方互评） */
function evaluateTask(taskNo, stars, content) {
  const s = ensure()
  const t = findTask(taskNo)
  if (!t) return { code: 1, message: '任务不存在' }
  if (t.status !== 'DONE') return { code: 1, message: '订单完成后才能评价' }
  const me = s.user.openid
  if (t.publisherId !== me && t.runnerId !== me) return { code: 1, message: '只有订单双方可以评价' }
  if (!stars || stars < 1 || stars > 5) return { code: 1, message: '请选择 1–5 星' }

  const targetId = (t.publisherId === me) ? t.runnerId : t.publisherId
  const dup = (s.evals || []).some(e => e.taskNo === taskNo && e.fromId === me)
  if (dup) return { code: 1, message: '你已经评价过了' }

  s.evals = s.evals || []
  s.evals.push({
    evalNo: 'E' + Date.now(),
    taskNo,
    fromId: me,
    toId: targetId,
    stars: Number(stars),
    content: String(content || ''),
    createdAt: Date.now()
  })
  calcCredit()
  save()
  return { code: 0 }
}

/** 信用分：60 + 完成单数×2（上限 +25） − 违约×5 − 扣星×3，截断 0~100 */
function calcCredit() {
  const s = ensure()
  const done = s.tasks.filter(t => t.runnerId === s.user.openid && t.status === 'DONE').length
  // 违约只统计被发布者标记违约（breachTask）后取消的订单
  const breach = s.tasks.filter(t => t.runnerId === s.user.openid && t.status === 'CANCELLED' && t.breach).length
  const evals = (s.evals || []).filter(e => e.toId === s.user.openid)
  const loss = evals.length
    ? 5 - evals.reduce((a, e) => a + e.stars, 0) / evals.length
    : 0
  let score = 60 + Math.min(done * 2, 25) - breach * 5 - loss * 3
  score = Math.max(0, Math.min(100, Math.round(score)))
  s.user.creditScore = score
  return score
}

function listEvals(taskNo) {
  return (ensure().evals || []).filter(e => !taskNo || e.taskNo === taskNo)
}

/** 站内消息 */
function notify(type, title, content, taskNo) {
  const s = ensure()
  s.notices = s.notices || []
  s.notices.unshift({
    noticeNo: 'N' + Date.now() + Math.floor(Math.random() * 90 + 10),
    type, title, content, taskNo: taskNo || '',
    read: false, createdAt: Date.now()
  })
  if (s.notices.length > 50) s.notices.length = 50
  save()
}

function listNotices() { return ensure().notices || [] }

function markAllRead() {
  const s = ensure()
  ;(s.notices || []).forEach(n => { n.read = true })
  save()
}

function unreadCount() { return (ensure().notices || []).filter(n => !n.read).length }

/** 发起申诉：订单完成后 48 小时内、订单双方可发起 */
function createAppeal(taskNo, reason) {
  const s = ensure()
  const t = findTask(taskNo)
  if (!t) return { code: 1, message: '任务不存在' }
  if (t.status !== 'DONE') return { code: 1, message: '订单完成后才能申诉' }
  const me = s.user.openid
  if (t.publisherId !== me && t.runnerId !== me) return { code: 1, message: '只有订单双方可以申诉' }
  const HOUR = 3600 * 1000
  if (Date.now() - (t.finishedAt || 0) > 48 * HOUR) return { code: 1, message: '已超过 48 小时申诉期' }
  if (!String(reason || '').trim()) return { code: 1, message: '请填写申诉理由' }

  s.appeals = s.appeals || []
  const dup = s.appeals.some(a => a.taskNo === taskNo && a.fromId === me)
  if (dup) return { code: 1, message: '你已就该订单申诉过' }

  s.appeals.push({
    appealNo: 'A' + Date.now(), taskNo,
    fromId: me, reason: String(reason).trim(),
    status: 'PENDING', createdAt: Date.now()
  })
  notify('appeal', '申诉已受理', '我们将在 24 小时内处理你的申诉', taskNo)
  save()
  return { code: 0 }
}

function listAppeals() { return ensure().appeals || [] }

/** 超时自动确认：送达后 24 小时未确认的订单自动完成 */
function autoConfirmOverdue(hours) {
  const s = ensure()
  const HOUR = 3600 * 1000
  const limit = (hours || 24) * HOUR
  const now = Date.now()
  let n = 0
  s.tasks.forEach(t => {
    if (t.status === 'CONFIRMING' && t.deliveredAt && now - t.deliveredAt > limit) {
      t.status = 'DONE'
      t.finishedAt = now
      t.autoConfirmed = true
      if (t.runnerId === s.user.openid) {
        // 我是跑腿方：积分入账
        s.user.balance += t.rewardPoint
        pushFlow('EARN', t.rewardPoint, s.user.balance, t.taskNo, 'auto:' + t.taskNo)
      } else if (t.publisherId === s.user.openid) {
        // 我是发布者：解冻并划转（单用户 mock 中收款方账号不在本机，金额记入流水 amount）
        s.user.frozen = Math.max(0, s.user.frozen - t.rewardPoint)
        pushFlow('TRANSFER', 0, s.user.balance, t.taskNo, 'auto:' + t.taskNo, { amount: t.rewardPoint, toUserId: t.runnerId })
      }
      notify('order', '订单已自动确认', '24 小时未确认，系统已自动完成并划转积分', t.taskNo)
      n++
    }
  })
  if (n) save()
  return n
}

/** 接单 */
function acceptTask(taskNo) {
  const s = ensure()
  const t = findTask(taskNo)
  if (!s.user.certified) return { code: 1, message: '请先完成实名认证' }
  if (!t) return { code: 1, message: '任务不存在' }
  if (t.status !== 'PENDING') return { code: 1, message: '手慢了，该任务已被接单' }
  if (t.publisherId === s.user.openid) return { code: 1, message: '不能接自己发布的任务' }
  if (t.deadline <= Date.now()) return { code: 1, message: '任务已过期' }
  t.status = 'ACCEPTED'
  notify('task', '接单成功', '你已接下该任务，请尽快取件', taskNo)
  t.runnerId = s.user.openid
  t.runnerName = s.user.nickname
  t.acceptedAt = Date.now()
  save()
  return { code: 0, data: t }
}

/** 确认收货：解冻需求方、划转给跑腿方（两段式第二步） */
function confirmTask(taskNo) {
  const s = ensure()
  const t = findTask(taskNo)
  if (!t) return { code: 1, message: '任务不存在' }
  if (t.status !== 'CONFIRMING') return { code: 1, message: '当前状态不可确认' }
  const me = s.user.openid
  const isPublisher = t.publisherId === me
  const isRunner = t.runnerId === me

  if (isPublisher && !isRunner) {
    // 我是发布者：解冻并支付给跑腿方。
    // 单用户 mock 中跑腿方账号不在本机，本地余额不变（delta=0），
    // 实际划转金额记入流水 amount 与 toUserId，接入云环境后由 pointTransfer 完成转账。
    s.user.frozen = Math.max(0, s.user.frozen - t.rewardPoint)
    t.status = 'DONE'
    t.finishedAt = Date.now()
    pushFlow('TRANSFER', 0, s.user.balance, taskNo, 'done:' + taskNo, { amount: t.rewardPoint, toUserId: t.runnerId })
    notify('order', '订单已完成', '积分已划转给跑腿方', taskNo)
  } else if (isRunner) {
    // 我是跑腿方：演示环境下模拟「发布者已确认」，积分入账
    s.user.balance += t.rewardPoint
    t.status = 'DONE'
    t.finishedAt = Date.now()
    pushFlow('EARN', t.rewardPoint, s.user.balance, taskNo, 'earn:' + taskNo)
    notify('order', '积分到账', '订单已完成，积分已入账', taskNo)
  } else {
    return { code: 1, message: '只有订单双方可以确认' }
  }
  save()
  return { code: 0, data: t }
}

/** 取消：解冻积分 */
function cancelTask(taskNo) {
  const s = ensure()
  const t = findTask(taskNo)
  if (!t) return { code: 1, message: '任务不存在' }
  if (t.status !== 'PENDING') return { code: 1, message: '任务已被接单，无法取消' }
  if (t.publisherId !== s.user.openid) return { code: 1, message: '只有发布者可以取消' }
  s.user.balance += t.rewardPoint
  s.user.frozen -= t.rewardPoint
  t.status = 'CANCELLED'
  pushFlow('UNFREEZE', t.rewardPoint, s.user.balance, taskNo, 'cancel:' + taskNo)
  save()
  return { code: 0, data: t }
}

/** 跑腿方违约：发布者对已接单未完成的订单标记违约，取消订单并解冻，违约记录计入跑腿方信用分 */
function breachTask(taskNo) {
  const s = ensure()
  const t = findTask(taskNo)
  if (!t) return { code: 1, message: '任务不存在' }
  if (t.publisherId !== s.user.openid) return { code: 1, message: '只有发布者可以标记违约' }
  if (t.status !== 'ACCEPTED' && t.status !== 'PICKING') return { code: 1, message: '当前状态不可标记违约' }
  s.user.balance += t.rewardPoint
  s.user.frozen = Math.max(0, s.user.frozen - t.rewardPoint)
  t.status = 'CANCELLED'
  t.breach = true
  t.cancelledAt = Date.now()
  pushFlow('UNFREEZE', t.rewardPoint, s.user.balance, taskNo, 'breach:' + taskNo)
  notify('order', '订单已取消', '跑腿方违约，积分已解冻，将影响其信用分', taskNo)
  save()
  return { code: 0, data: t }
}

function listFlows() { return ensure().flows }

/** 对账：Σ流水 = 余额 + 冻结（演示用） */
function reconcile() {
  const s = ensure()
  const sum = s.flows.reduce((a, f) => a + f.delta, 0)
  const expectBalance = (s.initialBalance || 0) + sum
  // 在途冻结：接单后到确认收货前，冻结分仍在（ACCEPTED/PICKING/CONFIRMING 三个阶段都算）
  const IN_FLIGHT = ['ACCEPTED', 'PICKING', 'CONFIRMING']
  const inFlight = s.tasks
    .filter(t => IN_FLIGHT.includes(t.status) && t.publisherId === s.user.openid)
    .reduce((a, t) => a + t.rewardPoint, 0)
  return {
    flowsSum: sum,
    balance: s.user.balance,
    expectBalance,
    frozen: s.user.frozen,
    inFlight,
    ok: expectBalance === s.user.balance && inFlight === s.user.frozen
  }
}

function reset() {
  state = null
  wx.removeStorageSync(KEY)
  init()
}

module.exports = {
  init, currentUser, listTasks, myPublished, myAccepted, findTask,
  createTask, acceptTask, confirmTask, cancelTask, breachTask, listFlows, reconcile, reset,
  certify, isCertified, updateNickname,
  uploadProof, deliverTask, evaluateTask, calcCredit, listEvals,
  notify, listNotices, markAllRead, unreadCount, createAppeal, listAppeals, autoConfirmOverdue
}
