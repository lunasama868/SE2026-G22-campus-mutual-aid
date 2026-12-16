const store = require('../../utils/store')

Page({
  data: { studentNo: '', certified: false },

  onShow() {
    const u = store.currentUser()
    this.setData({ certified: !!u.certified, studentNo: u.studentNo || '' })
  },

  onInput(e) {
    this.setData({ studentNo: e.detail.value })
  },

  submit() {
    const r = store.certify(this.data.studentNo)
    if (r.code !== 0) return wx.showToast({ title: r.message, icon: 'none' })
    wx.showToast({ title: '认证通过', icon: 'success' })
    this.setData({ certified: true })
    setTimeout(() => wx.navigateBack(), 700)
  }
})
