const store = require('../../utils/store')

Page({
  data: { task: null, leftText: '', showLeft: false, canSeeCode: false, isRunner: false, isPublisher: false, inOrder: false, evaluated: false },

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
      if (ms > 0) {
        const h = Math.floor(ms / 3600000)
        leftText = h > 0 ? h + ' 小时' : Math.max(1, Math.floor(ms / 60000)) + ' 分钟'
      } else {
        leftText = '已过期'
      }
    }
    const isRunner = !!(task && task.runnerId === me)
    const isPublisher = !!(task && task.publisherId === me)
    const evaluated = store.listEvals(this.taskNo).some(e => e.fromId === me)
    const showLeft = !!task && (task.status === 'PENDING' || task.status === 'ACCEPTED' || task.status === 'PICKING')
    const canSeeCode = !!task && (isRunner || isPublisher)
    this.setData({ task, leftText, showLeft, canSeeCode, isRunner, isPublisher, inOrder: isRunner || isPublisher, evaluated })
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
    const isRunner = this.data.isRunner
    wx.showModal({
      title: '确认收货',
      content: isRunner ? '模拟对方确认收货，积分将入账' : '确认后将把冻结的积分划转给跑腿方',
      success: (res) => {
        if (!res.confirm) return
        const r = store.confirmTask(this.taskNo)
        if (r.code !== 0) return wx.showToast({ title: r.message, icon: 'none' })
        wx.showToast({ title: '已完成', icon: 'success' })
        this.refresh()
      }
    })
  },

  breach() {
    wx.showModal({
      title: '标记违约',
      content: '将取消订单、解冻积分，并影响跑腿方信用分',
      success: (res) => {
        if (!res.confirm) return
        const r = store.breachTask(this.taskNo)
        if (r.code !== 0) return wx.showToast({ title: r.message, icon: 'none' })
        wx.showToast({ title: '已取消', icon: 'success' })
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
