const store = require('../../utils/store')

const ST = { PENDING: '待处理', ACCEPTED: '已受理', REJECTED: '已驳回' }

Page({
  data: { taskNo: '', task: null, reason: '', list: [] },

  onLoad(q) { this.setData({ taskNo: q.taskNo || '' }) },

  onShow() {
    this.setData({
      task: store.findTask(this.data.taskNo),
      list: store.listAppeals().map(a => ({
        ...a,
        statusText: ST[a.status] || a.status,
        timeText: new Date(a.createdAt).toLocaleString()
      }))
    })
  },

  onReason(e) { this.setData({ reason: e.detail.value }) },

  submit() {
    const r = store.createAppeal(this.data.taskNo, this.data.reason)
    if (r.code !== 0) return wx.showToast({ title: r.message, icon: 'none' })
    wx.showToast({ title: '申诉已提交', icon: 'success' })
    this.setData({ reason: '' })
    this.onShow()
  }
})
