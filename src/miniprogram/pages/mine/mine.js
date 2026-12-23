const store = require('../../utils/store')

const TYPES = { FREEZE: '发布任务（冻结）', UNFREEZE: '解冻', EARN: '获得', SPEND: '消耗', TRANSFER: '支付给跑腿方' }

Page({
  data: { user: {}, flows: [], certified: false, unread: 0 },

  onShow() { this.refresh() },

  refresh() {
    const flows = store.listFlows().map(f => ({
      ...f,
      typeText: TYPES[f.type] || f.type,
      timeText: new Date(f.createdAt).toLocaleString()
    }))
    this.setData({ user: store.currentUser(), flows, certified: store.isCertified(), unread: store.unreadCount() })
  },

  goProfile() { wx.navigateTo({ url: '/pages/profile/profile' }) },
  goPoints() { wx.navigateTo({ url: '/pages/points/points' }) },
  goAbout() { wx.navigateTo({ url: '/pages/about/about' }) },

  goNotices() {
    wx.navigateTo({ url: '/pages/notices/notices' })
  },

  goAuth() {
    wx.navigateTo({ url: '/pages/auth/auth' })
  },

  reconcile() {
    const r = store.reconcile()
    wx.showModal({
      title: '对账结果',
      content: `流水合计 ${r.flowsSum}，可用余额 ${r.balance}，冻结 ${r.frozen}`,
      showCancel: false
    })
  },

  reset() {
    wx.showModal({
      title: '重置数据',
      content: '将清空本地数据并恢复到初始状态',
      success: (res) => {
        if (!res.confirm) return
        store.reset()
        this.refresh()
        wx.showToast({ title: '已重置', icon: 'success' })
      }
    })
  }
})
