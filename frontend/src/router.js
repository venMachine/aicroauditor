import { createRouter, createWebHistory } from 'vue-router'
import { readToken } from './api'

const routes = [
  { path: '/', component: () => import('./views/Home.vue') },
  // Макет новой главной — на согласовании
  { path: '/new', component: () => import('./views/NewHome.vue'), meta: { bare: true } },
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

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (to, from, saved) => saved || { top: 0 }
})

router.beforeEach((to) => {
  if (to.meta.auth && !readToken()) return { path: '/login', query: { redirect: to.fullPath } }
})

export default router
