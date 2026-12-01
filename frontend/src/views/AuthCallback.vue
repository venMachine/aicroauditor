<template>
  <div class="auth-callback">
    <div class="loading">{{ $t('auth.callback') }}</div>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useStore } from '../store'

const route = useRoute()
const router = useRouter()
const store = useStore()

onMounted(async () => {
  // Токен приходит во фрагменте (#token=...), старый вариант — в query
  const hashParams = new URLSearchParams(window.location.hash.slice(1))
  const token = hashParams.get('token') || route.query.token
  // Убираем токен из адресной строки и истории
  window.history.replaceState(null, '', window.location.pathname)

  if (!token) return router.replace('/login?error=google_auth_failed')
  store.setToken(token)
  try {
    await store.fetchProfile()
    router.replace('/dashboard')
  } catch {
    router.replace('/login?error=google_auth_failed')
  }
})
</script>

<style scoped>
.auth-callback {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
}
.loading {
  font-size: 1.2rem;
  color: #636e72;
}
</style>
