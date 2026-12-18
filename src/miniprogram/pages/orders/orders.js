const store = require('../../utils/store')

const STATUS = {
  PENDING: '待接单',
  ACCEPTED: '已接单',
  PICKING: '取件中',
  CONFIRMING: '待确认',
  DONE: '已完成',
  CANCELLED: '已取消'
}

Page({
  data: { tab: 'mine', list: [] },

  onShow() { this.refresh() },

  switchTab(e) {
    this.setData({ tab: e.currentTarget.dataset.tab }, () => this.refresh())
  },

  refresh() {
    const raw = this.data.tab === 'mine' ? store.myPublished() : store.myAccepted()
    const list = raw.map(t => ({ ...t, statusText: STATUS[t.status] || t.status }))
    this.setData({ list })
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/detail/detail?taskNo=' + e.currentTarget.dataset.no })
  }
})
