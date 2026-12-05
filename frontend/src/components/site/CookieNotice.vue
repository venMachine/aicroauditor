<template>
  <!-- Плашка про cookies (Яндекс Метрика). Показывается только в браузере после монтирования:
       в пререндере главной её нет, гидратация не расходится. -->
  <div v-if="visible" ref="el" class="ai cookie" role="region" :aria-label="t('cookie.label')">
    <!-- На телефоне «Подробнее» скрыто, ссылкой на политику служит сам текст: плашка в одну строку -->
    <p class="cookie-text">
      <router-link to="/privacy#privacy-analytics" class="cookie-link"><span class="cookie-full">{{ t('cookie.text') }}</span><span class="cookie-short">{{ t('cookie.text_short') }}</span><span class="cookie-more">{{ t('cookie.more') }}</span></router-link>
    </p>
    <button type="button" class="btn btn-coral cookie-ok" @click="accept">{{ t('cookie.ok') }}</button>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'

const KEY = 'cookie_notice_ok'
const { t } = useI18n()
const visible = ref(false)
const el = ref(null)

// Пока плашка видна, у страницы нижний отступ на её высоту (только на телефоне, см. site.css):
// конец страницы и нижние кнопки не прячутся под плашкой
const root = typeof document !== 'undefined' ? document.documentElement : null
let ro = null
const setSpace = () => { if (root && el.value) root.style.setProperty('--cookie-space', el.value.offsetHeight + 'px') }
watch(visible, async (on) => {
  if (!root) return
  ro?.disconnect(); ro = null
  if (!on) { root.classList.remove('has-cookie'); root.style.removeProperty('--cookie-space'); return }
  await nextTick()
  setSpace()
  root.classList.add('has-cookie')
  if (typeof ResizeObserver !== 'undefined' && el.value) { ro = new ResizeObserver(setSpace); ro.observe(el.value) }
})

onMounted(() => {
  try { visible.value = !localStorage.getItem(KEY) } catch { visible.value = true }
})
onUnmounted(() => { visible.value = false; ro?.disconnect() })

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
.ai .cookie-link { color: inherit; text-decoration: none; }
.cookie-more { color: #b9bde3; margin-left: .35em; text-decoration: underline; text-underline-offset: 3px; white-space: nowrap; }
.cookie-link:hover .cookie-more { color: var(--white); }
.cookie-short { display: none; }
.ai .cookie-ok { flex: none; height: 46px; padding: 0 22px; font-size: 16px; }

/* Телефон: полоса во всю ширину внизу, одна строка — текст (он же ссылка на политику) и «Понятно» */
@media (max-width: 560px) {
  .ai.cookie {
    left: 0; right: 0; bottom: 0; max-width: none; gap: 8px; border-radius: 16px 16px 0 0;
    padding: 8px 8px 8px 14px; padding-bottom: calc(8px + env(safe-area-inset-bottom));
  }
  .cookie-text { flex: 1; font-size: 13px; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ai .cookie-link { text-decoration: underline; text-decoration-color: rgba(185, 189, 227, 0.5); text-underline-offset: 3px; }
  .cookie-more { display: none; }
  .ai .cookie-ok { height: 36px; padding: 0 14px; font-size: 14px; }
}
/* Уже 375 px полный текст в строку не помещается — короткий вариант */
@media (max-width: 374px) {
  .cookie-full { display: none; }
  .cookie-short { display: inline; }
}
</style>
