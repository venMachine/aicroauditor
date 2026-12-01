import { defineStore } from 'pinia'
import axios from 'axios'
import { readToken, saveToken } from './api'

export const useStore = defineStore('main', {
  state: () => ({
    token: readToken(),
    user: null,
    audits: []
  }),

  actions: {
    setToken(token) {
      this.token = token
      saveToken(token)
    },

    clearToken() {
      this.token = null
      this.user = null
      this.audits = []
      saveToken(null)
    },

    // 401 обрабатывает перехватчик в api.js; сетевые ошибки не разлогинивают
    async fetchProfile() {
      if (!this.token) return null
      const res = await axios.get('/api/auth/profile')
      this.user = res.data
      return res.data
    },

    async fetchAudits() {
      if (!this.token) return []
      const res = await axios.get('/api/audit')
      this.audits = res.data
      return res.data
    }
  }
})
