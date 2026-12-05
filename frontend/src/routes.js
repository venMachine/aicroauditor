// Маршруты отдельно от router.js: их импортирует и браузер, и серверный рендер (scripts/prerender.mjs)
import { readToken } from './api'
import { safeRedirect } from './authRedirect'
// Новая главная грузится сразу, без отдельного чанка: на один сетевой запрос меньше до первого экрана
import NewHome from './views/NewHome.vue'

export const routes = [
  // Новый маршрут добавьте и в nginx (deploy/nginx-404.conf), иначе сервер отдаст его с кодом 404
  { path: '/', component: NewHome, meta: { bare: true } },
  // Адрес макета на время согласования — ведёт на главную
  { path: '/new', redirect: '/' },
  { path: '/login', component: () => import('./views/Login.vue') },
  { path: '/register', component: () => import('./views/Register.vue') },
  { path: '/auth/callback', component: () => import('./views/AuthCallback.vue') },
  { path: '/dashboard', component: () => import('./views/Dashboard.vue'), meta: { auth: true } },
  { path: '/pricing', component: () => import('./views/Pricing.vue'), meta: { auth: true } },
  { path: '/audit/:id', component: () => import('./views/AuditResult.vue'), meta: { auth: true, bare: true } },
  // Публичная ссылка «Поделиться»: отчёт без входа
  { path: '/r/:token', component: () => import('./views/AuditResult.vue'), meta: { bare: true } },
  { path: '/offer', component: () => import('./views/Offer.vue') },
  { path: '/contacts', component: () => import('./views/Contacts.vue') },
  { path: '/privacy', component: () => import('./views/Privacy.vue') },
  { path: '/requisites', component: () => import('./views/Requisites.vue') },
  { path: '/:pathMatch(.*)*', component: () => import('./views/NotFound.vue') }
]

export function installGuards(router) {
  router.beforeEach((to) => {
    // Уже вошёл: вход и регистрация не нужны — сразу туда, куда шёл (например, к оплате), или в кабинет
    if ((to.path === '/login' || to.path === '/register') && readToken()) {
      return safeRedirect(to.query.redirect) || '/dashboard'
    }
    if (to.meta.auth && !readToken()) {
      // «Купить» на главной: гостю сначала регистрация, потом обратно к оплате выбранного тарифа
      if (to.path === '/pricing' && to.query.plan) return { path: '/register', query: { redirect: to.fullPath } }
      return { path: '/login', query: { redirect: to.fullPath } }
    }
  })
}
