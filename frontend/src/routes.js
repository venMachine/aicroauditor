// Маршруты отдельно от router.js: их импортирует и браузер, и серверный рендер (scripts/prerender.mjs)
import { readToken } from './api'
// Новая главная грузится сразу, без отдельного чанка: на один сетевой запрос меньше до первого экрана
import NewHome from './views/NewHome.vue'

export const routes = [
  { path: '/', component: () => import('./views/Home.vue') },
  // Макет новой главной — на согласовании
  { path: '/new', component: NewHome, meta: { bare: true } },
  { path: '/login', component: () => import('./views/Login.vue') },
  { path: '/register', component: () => import('./views/Register.vue') },
  { path: '/auth/callback', component: () => import('./views/AuthCallback.vue') },
  { path: '/dashboard', component: () => import('./views/Dashboard.vue'), meta: { auth: true } },
  { path: '/pricing', component: () => import('./views/Pricing.vue'), meta: { auth: true } },
  { path: '/audit/:id', component: () => import('./views/AuditResult.vue'), meta: { auth: true } },
  { path: '/offer', component: () => import('./views/Offer.vue') },
  { path: '/contacts', component: () => import('./views/Contacts.vue') },
  { path: '/privacy', component: () => import('./views/Privacy.vue') },
  { path: '/requisites', component: () => import('./views/Requisites.vue') },
  { path: '/:pathMatch(.*)*', component: () => import('./views/NotFound.vue') }
]

export function installGuards(router) {
  router.beforeEach((to) => {
    if (to.meta.auth && !readToken()) return { path: '/login', query: { redirect: to.fullPath } }
  })
}
