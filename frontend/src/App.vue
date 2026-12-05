<template>
  <div id="app">
    <!-- Главная и отчёт (meta.bare) рисуют свои шапку и подвал, остальные страницы — общие, как на главной -->
    <router-view v-if="route.meta.bare" />
    <div v-else class="ai site" :lang="locale">
      <SiteHeader />
      <main class="site-main"><router-view /></main>
      <SiteFooter />
    </div>
    <CookieNotice />
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useStore } from './store'
import { useI18n } from 'vue-i18n'
import SiteHeader from './components/site/SiteHeader.vue'
import SiteFooter from './components/site/SiteFooter.vue'
import CookieNotice from './components/site/CookieNotice.vue'
import './components/site/site.css'

const store = useStore()
const route = useRoute()
const { locale } = useI18n()

// Заголовок авторизации уже выставлен в api.js; 401 обрабатывает перехватчик
onMounted(async () => {
  if (!store.token) return
  try {
    await Promise.all([store.fetchProfile(), store.fetchAudits()])
  } catch (error) {
    console.error('Не удалось загрузить профиль:', error.message)
  }
})
</script>
