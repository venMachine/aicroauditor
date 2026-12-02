import { createRouter, createWebHistory } from 'vue-router'
import { routes, installGuards } from './routes'

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (to, from, saved) => saved || { top: 0 }
})

installGuards(router)

export default router
