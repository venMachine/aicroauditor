<template>
  <!-- Плашка про cookies (Яндекс Метрика). Показывается только в браузере после монтирования:
       в пререндере главной её нет, гидратация не расходится. -->
  <div v-if="visible" class="ai cookie" role="region" :aria-label="t('cookie.label')">
    <p class="cookie-text">
      {{ t('cookie.text') }}
      <router-link to="/privacy#privacy-analytics" class="cookie-more">{{ t('cookie.more') }}</router-link>
    </p>
    <button type="button" class="btn btn-coral cookie-ok" @click="accept">{{ t('cookie.ok') }}</button>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'

const KEY = 'cookie_notice_ok'
const { t } = useI18n()
const visible = ref(false)

onMounted(() => {
  try { visible.value = !localStorage.getItem(KEY) } catch { visible.value = true }
})

const accept = () => {
  visible.value = false
  try { localStorage.setItem(KEY, '1') } catch { /* без localStorage плашка вернётся на следующей странице */ }
}
</script>

<style scoped>
.ai.cookie {
  --text: 'Golos Text Swap', 'Golos Fallback', system-ui, -apple-system, 'Segoe UI', sans-serif;
  position: fixed; left: 24px; bottom: 24px; z-index: 50;
  display: flex; align-items: center; gap: 20px;
  max-width: 600px; padding: 16px 16px 16px 24px; border-radius: 24px;
  background: var(--night); color: var(--on-dark);
  box-shadow: 0 0 0 1px rgba(185, 189, 227, 0.16), 0 18px 40px rgba(11, 13, 26, 0.28);
}
.cookie-text { font-size: 16px; line-height: 1.45; }
.cookie-more { color: #b9bde3; text-underline-offset: 3px; white-space: nowrap; }
.cookie-more:hover { color: var(--white); }
.ai .cookie-ok { flex: none; height: 46px; padding: 0 22px; font-size: 16px; }

@media (max-width: 560px) {
  .ai.cookie { left: 12px; right: 12px; bottom: 12px; max-width: none; padding: 14px 14px 14px 18px; gap: 14px; }
  .cookie-text { font-size: 15px; }
  .ai .cookie-ok { height: 42px; padding: 0 18px; }
}
</style>
