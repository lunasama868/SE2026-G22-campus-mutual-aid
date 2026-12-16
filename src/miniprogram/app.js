const store = require('./utils/store')

App({
  globalData: {
    user: null
  },
  onLaunch() {
    store.init()
    this.globalData.user = store.currentUser()
  }
})
