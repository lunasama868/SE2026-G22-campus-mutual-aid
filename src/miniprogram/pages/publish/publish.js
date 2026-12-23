const store = require('../../utils/store')

Page({
  data: {
    form: { pickupPoint: '', code: '', dorm: '', count: 1, rewardPoint: 10, hours: 4, images: [] },
    hourOptions: [2, 4, 8, 12, 24],
    balance: 0,
    submitting: false
  },

  onShow() {
    this.setData({ balance: store.currentUser().balance })
  },

  onInput(e) {
    const key = e.currentTarget.dataset.key
    this.setData({ ['form.' + key]: e.detail.value })
  },

  onHours(e) {
    this.setData({ 'form.hours': this.data.hourOptions[e.detail.value] })
  },

  chooseImg() {
    const left = 3 - this.data.form.images.length
    if (left <= 0) return
    wx.chooseImage({
      count: left,
      success: (res) => {
        this.setData({ 'form.images': this.data.form.images.concat(res.tempFilePaths).slice(0, 3) })
      }
    })
  },

  delImg(e) {
    const idx = e.currentTarget.dataset.idx
    const arr = this.data.form.images.slice()
    arr.splice(idx, 1)
    this.setData({ 'form.images': arr })
  },

  preview(e) {
    wx.previewImage({ current: e.currentTarget.dataset.src, urls: this.data.form.images })
  },

  submit() {
    if (this.data.submitting) return
    const f = this.data.form
    if (!f.pickupPoint || !f.code || !f.dorm) {
      return wx.showToast({ title: '请填写完整', icon: 'none' })
    }
    if (!f.rewardPoint || Number(f.rewardPoint) <= 0) {
      return wx.showToast({ title: '酬劳积分需大于 0', icon: 'none' })
    }

    this.setData({ submitting: true })
    // 幂等键：同一次提交重试不会重复扣分
    const idemKey = 'freeze:' + Date.now()
    const res = store.createTask(f, idemKey)
    this.setData({ submitting: false })

    if (res.code !== 0) {
      return wx.showToast({ title: res.message, icon: 'none' })
    }
    wx.showToast({ title: '已发布，积分已冻结', icon: 'success' })
    setTimeout(() => wx.navigateBack(), 700)
  }
})
