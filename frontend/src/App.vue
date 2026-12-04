<template>
  <div id="app">
    <!-- Главная и отчёт (meta.bare) рисуют свои шапку и подвал, остальные страницы — общие, как на главной -->
    <router-view v-if="route.meta.bare" />
    <div v-else class="ai site" :lang="locale">
      <SiteHeader />
      <main class="site-main"><router-view /></main>
      <SiteFooter />
    </div>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useStore } from './store'
import { useI18n } from 'vue-i18n'
import SiteHeader from './components/site/SiteHeader.vue'
import SiteFooter from './components/site/SiteFooter.vue'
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

<style lang="scss">
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html {
  font-size: 16px;
  -webkit-text-size-adjust: 100%;
}

body {
  margin: 0;
  padding: 0;
  overflow-x: hidden;
  width: 100%;
}

#app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
  width: 100%;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 20px;
  width: 100%;
}

@media (max-width: 768px) {
  .container {
    padding: 0 16px;
  }
}

@media (max-width: 480px) {
  .container {
    padding: 0 12px;
  }
}
</style>