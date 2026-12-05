import { createRouter, createWebHistory } from 'vue-router'
import { routes, installGuards } from './routes'

const router = createRouter({
  history: createWebHistory(),
  routes,
  // #якорь (например, /privacy#privacy-analytics из плашки cookies) — к разделу, иначе наверх
  scrollBehavior: (to, from, saved) => saved || (to.hash ? { el: to.hash, top: 24 } : { top: 0 })
})

installGuards(router)

export default router
