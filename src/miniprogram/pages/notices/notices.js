const store = require('../../utils/store')

Page({
  data: { list: [] },

  onShow() { this.refresh() },

  refresh() {
    const list = store.listNotices().map(n => ({
      ...n,
      timeText: new Date(n.createdAt).toLocaleString()
    }))
    this.setData({ list })
  },

  readAll() {
    store.markAllRead()
    this.refresh()
    wx.showToast({ title: '已全部标为已读', icon: 'success' })
  }
})
