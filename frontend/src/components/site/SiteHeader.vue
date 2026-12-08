<template>
  <!-- Шапка внутренних страниц: как на главной (тёмная, логотип Unbounded, «Войти» с обводкой) -->
  <header class="site-header">
    <div class="wrap head-row">
      <router-link to="/" class="logo" :aria-label="t('nav.home')">AI CRO Auditor</router-link>

      <nav v-if="!user" class="head-nav" :aria-label="t('nav.sections')">
        <a href="/#report">{{ t('nav.report') }}</a>
        <a href="/#pricing">{{ t('nav.pricing') }}</a>
        <a href="/#faq">{{ t('nav.faq') }}</a>
      </nav>

      <div class="head-right">
        <template v-if="user">
          <router-link v-if="user.isAdmin === true" to="/admin" class="head-link head-admin">{{ t('nav.admin') }}</router-link>
          <router-link to="/dashboard" class="head-link">{{ t('nav.dashboard') }}</router-link>
          <router-link to="/pricing" class="head-credits tnum">{{ t('nav.credits', user.credits ?? 0) }}</router-link>
          <button type="button" class="head-link head-logout" @click="logout">{{ t('nav.logout') }}</button>
        </template>
        <router-link v-else-if="!onAuthPage" to="/login" class="head-login">{{ t('nav.signin') }}</router-link>
      </div>
    </div>
  </header>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useStore } from '../../store'

const { t } = useI18n()
const store = useStore()
const route = useRoute()
const router = useRouter()
const user = computed(() => store.user)
const onAuthPage = computed(() => route.path === '/login' || route.path === '/register')

const logout = () => {
  store.clearToken()
  router.push('/')
}
</script>

<style scoped>
.site-header { background: var(--night); border-bottom: 1px solid #1d2140; }
.head-row { display: flex; align-items: center; gap: 32px; height: 72px; }
.logo { font: 700 16px/1 var(--head); color: var(--white); text-decoration: none; letter-spacing: -0.01em; white-space: nowrap; }
.head-nav { display: flex; gap: 28px; margin-left: auto; }
.head-nav a, .head-link { color: var(--on-dark-2); text-decoration: none; font-size: 16px; }
.head-nav a:hover, .head-link:hover { color: var(--white); }
.head-right { display: flex; align-items: center; gap: 22px; margin-left: auto; }
.head-nav + .head-right { margin-left: 0; }
.head-logout { background: none; border: 0; padding: 0; font: inherit; font-size: 16px; cursor: pointer; }
.head-credits { padding: 8px 14px; border-radius: 999px; background: rgba(185, 189, 227, 0.12); color: var(--white); text-decoration: none; font-size: 15px; font-weight: 600; white-space: nowrap; }
.head-credits:hover { background: rgba(185, 189, 227, 0.22); }
.head-login { padding: 10px 18px; border-radius: 999px; box-shadow: inset 0 0 0 1.5px rgba(185, 189, 227, 0.45); color: var(--white); text-decoration: none; font-size: 16px; }
.head-login:hover { box-shadow: inset 0 0 0 1.5px var(--white); }
.router-link-active.head-link { color: var(--white); }

@media (max-width: 860px) {
  .head-nav { display: none; }
  .head-nav + .head-right { margin-left: auto; }
}
@media (max-width: 560px) {
  /* На телефоне ссылка «Админка» не помещается рядом с логотипом: страница открывается по адресу /admin */
  .head-admin { display: none; }
  .head-row { height: 64px; gap: 16px; }
  .head-right { gap: 14px; }
  .head-credits { display: none; }
  .head-nav a, .head-link, .head-logout, .head-login { font-size: 15px; }
}
</style>
