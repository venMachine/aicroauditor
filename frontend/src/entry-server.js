// Серверный рендер для пререндера публичных страниц на этапе сборки (scripts/prerender.mjs).
// Разметка совпадает с первым рендером в браузере, поэтому там она «оживляется» гидратацией, а не строится заново.
import { createSSRApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import App from './App.vue'
import i18n from './i18n'
import { routes } from './routes'

export async function render(url) {
  const app = createSSRApp(App)
  const router = createRouter({ history: createMemoryHistory(), routes })
  app.use(createPinia())
  app.use(router)
  app.use(i18n)
  await router.push(url)
  await router.isReady()
  return renderToString(app)
}
