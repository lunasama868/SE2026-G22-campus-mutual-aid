const store = require('../../utils/store')

Page({
  data: { task: null, leftText: '', showLeft: false, canSeeCode: false, isRunner: false, evaluated: false },

  onLoad(q) {
    this.taskNo = q.taskNo
  },

  onShow() {
    this.refresh()
  },

  refresh() {
    const task = store.findTask(this.taskNo)
    const me = store.currentUser().openid
    let leftText = ''
    if (task) {
      const ms = task.deadline - Date.now()
      leftText = ms > 0 ? Math.floor(ms / 3600000) + ' 小时' : '已过期'
    }
    const evaluated = store.listEvals(this.taskNo).some(e => e.fromId === me)
    const showLeft = !!task && (task.status === 'PENDING' || task.status === 'ACCEPTED' || task.status === 'PICKING')
    const canSeeCode = !!task && (task.runnerId === me || task.publisherId === me)
    this.setData({ task, leftText, showLeft, canSeeCode, isRunner: !!(task && task.runnerId === me), evaluated })
  },

  previewImg(e) {
    wx.previewImage({ current: e.currentTarget.dataset.src, urls: this.data.task.imgs || [] })
  },

  chooseProof() {
    wx.chooseImage({
      count: 1,
      success: (res) => {
        const url = res.tempFilePaths[0]
        const r = store.uploadProof(this.taskNo, url)
        if (r.code !== 0) return wx.showToast({ title: r.message, icon: 'none' })
        wx.showToast({ title: '凭证已上传', icon: 'success' })
        this.refresh()
      }
    })
  },

  deliver() {
    const r = store.deliverTask(this.taskNo)
    if (r.code !== 0) return wx.showToast({ title: r.message, icon: 'none' })
    wx.showToast({ title: '已送达', icon: 'success' })
    this.refresh()
  },

  goAppeal() {
    wx.navigateTo({ url: '/pages/appeal/appeal?taskNo=' + this.taskNo })
  },

  goEvaluate() {
    wx.navigateTo({ url: '/pages/evaluate/evaluate?taskNo=' + this.taskNo })
  },

  accept() {
    const r = store.acceptTask(this.taskNo)
    if (r.code !== 0) return wx.showToast({ title: r.message, icon: 'none' })
    wx.showToast({ title: '接单成功', icon: 'success' })
    this.refresh()
  },

  confirm() {
    wx.showModal({
      title: '确认收货',
      content: '确认后将把冻结的积分划转给跑腿方',
      success: (res) => {
        if (!res.confirm) return
        const r = store.confirmTask(this.taskNo)
        if (r.code !== 0) return wx.showToast({ title: r.message, icon: 'none' })
        wx.showToast({ title: '已完成', icon: 'success' })
        this.refresh()
      }
    })
  },

  cancel() {
    wx.showModal({
      title: '取消任务',
      content: '取消后冻结的积分将解冻回账户',
      success: (res) => {
        if (!res.confirm) return
        const r = store.cancelTask(this.taskNo)
        if (r.code !== 0) return wx.showToast({ title: r.message, icon: 'none' })
        wx.showToast({ title: '已取消', icon: 'success' })
        this.refresh()
      }
    })
  }
})
