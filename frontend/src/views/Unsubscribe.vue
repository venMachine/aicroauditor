<template>
  <div class="wrap unsubscribe">
    <section class="panel unsubscribe-card" aria-labelledby="unsubscribe-title">
      <h1 id="unsubscribe-title" class="unsubscribe-title">{{ t('unsubscribe.title') }}</h1>

      <template v-if="done">
        <p class="note note-info" role="status">{{ t('unsubscribe.success') }}</p>
        <router-link to="/dashboard" class="link">{{ t('unsubscribe.dashboard_link') }}</router-link>
      </template>
      <template v-else>
        <p v-if="token" class="unsubscribe-text">{{ t('unsubscribe.text') }}</p>
        <p v-if="errorMsg" class="note note-error" role="alert">{{ errorMsg }}</p>
        <button v-if="token" type="button" class="btn btn-coral" :disabled="loading" @click="unsubscribe">
          {{ loading ? t('unsubscribe.loading') : t('unsubscribe.button') }}
        </button>
      </template>
    </section>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import axios from 'axios'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '../api'

const { t } = useI18n()
const route = useRoute()
const token = typeof route.query.t === 'string' ? route.query.t : ''
const loading = ref(false)
const done = ref(false)
const errorMsg = ref(token ? '' : t('unsubscribe.invalid'))

// Ссылка из письма только показывает подтверждение: POST уходит после нажатия кнопки.
const unsubscribe = async () => {
  if (!token || loading.value) return
  loading.value = true
  errorMsg.value = ''
  try {
    await axios.post('/api/mail/unsubscribe', { t: token })
    done.value = true
  } catch (err) {
    errorMsg.value = err?.response?.data?.code === 'bad_token'
      ? t('unsubscribe.invalid')
      : apiErrorMessage(err, t)
  } finally {
    loading.value = false
  }
}

// Страницу по токену не индексируем; прежнюю директиву возвращаем при уходе.
const robotsMeta = typeof document !== 'undefined' ? document.querySelector('meta[name="robots"]') : null
const robotsBefore = robotsMeta?.getAttribute('content')
onMounted(() => robotsMeta?.setAttribute('content', 'noindex, nofollow'))
onUnmounted(() => {
  if (robotsMeta && robotsBefore != null) robotsMeta.setAttribute('content', robotsBefore)
})
</script>

<style scoped>
.unsubscribe { display: flex; justify-content: center; }
.unsubscribe-card { width: 100%; max-width: 480px; display: grid; justify-items: start; gap: 20px; }
.unsubscribe-title { font: 700 clamp(26px, 3vw, 34px)/1.15 var(--head); letter-spacing: -0.02em; }
.unsubscribe-text { color: var(--ink-2); line-height: 1.6; }
@media (max-width: 560px) {
  .unsubscribe-card { padding: 24px 20px; border-radius: 24px; }
}
</style>
