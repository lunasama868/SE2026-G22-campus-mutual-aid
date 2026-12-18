const store = require('../../utils/store')

Page({
  data: { list: [] },

  onShow() {
    this.refresh()
  },

  onPullDownRefresh() {
    this.refresh()
    wx.stopPullDownRefresh()
  },

  refresh() {
    const now = Date.now()
    const list = store.listTasks().map(t => ({
      ...t,
      leftText: this.leftText(t.deadline - now)
    }))
    this.setData({ list })
  },

  leftText(ms) {
    if (ms <= 0) return '已过期'
    const h = Math.floor(ms / 3600000)
    const m = Math.floor((ms % 3600000) / 60000)
    return h > 0 ? `剩 ${h} 小时` : `剩 ${m} 分钟`
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/detail/detail?taskNo=' + e.currentTarget.dataset.no })
  },

  goPublish() {
    wx.navigateTo({ url: '/pages/publish/publish' })
  }
})
