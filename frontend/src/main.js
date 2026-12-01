import './api'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import i18n from './i18n'
import { onUnauthorized } from './api'
import { useStore } from './store'
import './styles/main.scss'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(router)
app.use(i18n)

// Токен истёк или недействителен — выходим и отправляем на вход, если страница закрытая
onUnauthorized(() => {
  const store = useStore(pinia)
  if (!store.token) return
  store.clearToken()
  if (router.currentRoute.value.meta?.auth) router.push('/login?expired=1')
})

app.mount('#app')
