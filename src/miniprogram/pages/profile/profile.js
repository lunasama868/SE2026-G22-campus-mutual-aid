const store = require('../../utils/store')

Page({
  data: { user: {}, nickname: '', avatarText: '', certified: false },

  onShow() {
    const user = store.currentUser()
    this.setData({
      user, nickname: user.nickname, certified: !!user.certified,
      avatarText: (user.nickname || '?').slice(0, 1)
    })
  },

  onInput(e) { this.setData({ nickname: e.detail.value }) },

  save() {
    const r = store.updateNickname(this.data.nickname)
    if (r.code !== 0) return wx.showToast({ title: r.message, icon: 'none' })
    wx.showToast({ title: '已保存', icon: 'success' })
    setTimeout(() => wx.navigateBack(), 600)
  }
})
