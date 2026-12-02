<template>
  <div id="app">
    <!-- Страницы нового дизайна (meta.bare) рисуют свои шапку и подвал -->
    <Navbar v-if="!route.meta.bare" />
    <router-view />
    <Footer v-if="!route.meta.bare" />
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useStore } from './store'
import Navbar from './components/Navbar.vue'
import Footer from './components/Footer.vue'

const store = useStore()
const route = useRoute()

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
  background: #f0f2f8;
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