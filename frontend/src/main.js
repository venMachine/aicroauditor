import './api'
import { createApp, createSSRApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import i18n from './i18n'
import { onUnauthorized } from './api'
import { useStore } from './store'
import { trackPageViews } from './metrika'
import './styles/main.scss'

// Пререндеренная страница (scripts/prerender.mjs): «оживляем» готовый HTML (гидратация),
// а не строим заново — без повторной раскладки всей страницы. Остальные страницы — обычный монтаж.
const root = document.getElementById('app')
const prerendered = root.hasChildNodes() && !window.__PRERENDER__
const app = prerendered ? createSSRApp(App) : createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(router)
trackPageViews(router)
app.use(i18n)

// Токен истёк или недействителен — выходим и отправляем на вход, если страница закрытая
onUnauthorized(() => {
  const store = useStore(pinia)
  if (!store.token) return
  store.clearToken()
  if (router.currentRoute.value.meta?.auth) router.push('/login?expired=1')
})

// Для гидратации маршрут должен быть известен до первого рендера
router.isReady().then(() => app.mount(root))
