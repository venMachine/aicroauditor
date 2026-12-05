<template>
  <div class="auth-callback">
    <div class="loading">{{ $t('auth.callback') }}</div>
  </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { reachGoal } from '../metrika'
import { useStore } from '../store'
import { takeRedirect } from '../authRedirect'

const route = useRoute()
const router = useRouter()
const store = useStore()

onMounted(async () => {
  // Токен приходит во фрагменте (#token=...), старый вариант — в query
  const hashParams = new URLSearchParams(window.location.hash.slice(1))
  const token = hashParams.get('token') || route.query.token
  // new=1 — аккаунт создан этим входом через Google (routes/auth.js)
  const isNew = hashParams.get('new') === '1'
  // Убираем токен из адресной строки и истории
  window.history.replaceState(null, '', window.location.pathname)

  // Адрес возврата забираем сразу, даже если вход не удался: иначе он сработает при следующем входе
  const next = takeRedirect()
  if (!token) return router.replace('/login?error=google_auth_failed')
  store.setToken(token)
  try {
    await store.fetchProfile()
    if (isNew) reachGoal('register')
    router.replace(next || '/dashboard')
  } catch {
    router.replace('/login?error=google_auth_failed')
  }
})
</script>

<style scoped>
.auth-callback { display: flex; align-items: center; justify-content: center; min-height: 40vh; }
.loading { font-size: 18px; color: var(--muted); }
</style>
