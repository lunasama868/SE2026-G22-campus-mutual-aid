const store = require('../../utils/store')

Page({
  data: { taskNo: '', stars: 5, content: '' },

  onLoad(q) {
    this.setData({ taskNo: q.taskNo || '' })
  },

  onStar(e) {
    this.setData({ stars: Number(e.currentTarget.dataset.n) })
  },

  onContent(e) {
    this.setData({ content: e.detail.value })
  },

  submit() {
    const r = store.evaluateTask(this.data.taskNo, this.data.stars, this.data.content)
    if (r.code !== 0) return wx.showToast({ title: r.message, icon: 'none' })
    wx.showToast({ title: '评价已提交', icon: 'success' })
    setTimeout(() => wx.navigateBack(), 700)
  }
})
