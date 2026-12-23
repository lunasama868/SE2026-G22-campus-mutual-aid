const store = require('../../utils/store')
const TYPES = { FREEZE: '发布任务（冻结）', UNFREEZE: '解冻', EARN: '获得', SPEND: '消耗', TRANSFER: '支付给跑腿方' }

Page({
  data: { user: {}, list: [], filter: 'all' },

  onShow() { this.refresh() },

  onFilter(e) { this.setData({ filter: e.currentTarget.dataset.f }, () => this.refresh()) },

  refresh() {
    let raw = store.listFlows()
    if (this.data.filter === 'in') raw = raw.filter(f => f.delta > 0)
    if (this.data.filter === 'out') raw = raw.filter(f => f.delta < 0)
    this.setData({
      user: store.currentUser(),
      list: raw.map(f => ({
        ...f,
        typeText: TYPES[f.type] || f.type,
        timeText: new Date(f.createdAt).toLocaleString()
      }))
    })
  },

  reconcile() {
    const r = store.reconcile()
    wx.showModal({
      title: '对账结果',
      content: `流水合计 ${r.flowsSum}，可用余额 ${r.balance}，冻结 ${r.frozen}`,
      showCancel: false
    })
  }
})
