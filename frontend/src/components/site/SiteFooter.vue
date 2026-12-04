<template>
  <!-- Подвал внутренних страниц: как на главной, плюс переключатель языка -->
  <footer class="site-footer">
    <div class="wrap foot-row">
      <span>© 2026 AI CRO Auditor · <a href="mailto:hello@recomma.ru">hello@recomma.ru</a></span>
      <nav :aria-label="t('footer.docs')">
        <router-link to="/offer">{{ t('footer.offer') }}</router-link>
        <router-link to="/privacy">{{ t('footer.privacy') }}</router-link>
        <router-link to="/requisites">{{ t('footer.requisites') }}</router-link>
        <router-link to="/contacts">{{ t('footer.contacts') }}</router-link>
        <button type="button" class="lang" :lang="locale === 'ru' ? 'en' : 'ru'" @click="toggleLang">{{ t('footer.lang') }}</button>
      </nav>
    </div>
  </footer>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

const { t, locale } = useI18n()
const toggleLang = () => {
  locale.value = locale.value === 'ru' ? 'en' : 'ru'
  try { localStorage.setItem('lang', locale.value) } catch { /* приватный режим */ }
}
</script>

<style scoped>
.site-footer { padding: 28px 0; font-size: 15px; color: var(--muted); background: var(--white); border-top: 1px solid var(--line); }
.foot-row { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
nav { display: flex; gap: 22px; flex-wrap: wrap; align-items: baseline; }
a, .lang { color: var(--ink-2); text-decoration: none; }
a:hover, .lang:hover { color: var(--ink); text-decoration: underline; }
.lang { background: none; border: 0; padding: 0; font: inherit; cursor: pointer; }
</style>
