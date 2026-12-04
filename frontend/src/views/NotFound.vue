<template>
  <div class="wrap nf">
    <section class="panel nf-card">
      <img
        src="/landing/ai/step-scan-240.webp" srcset="/landing/ai/step-scan-240.webp 240w, /landing/ai/step-scan-480.webp 480w"
        sizes="180px" width="180" height="180" alt="" decoding="async"
      />
      <h1 class="nf-code tnum">404</h1>
      <p class="nf-text">{{ t('not_found.text') }}</p>
      <router-link to="/" class="btn btn-coral">{{ t('not_found.home') }}</router-link>
    </section>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style scoped>
.nf { display: flex; justify-content: center; }
.nf-card { width: 100%; max-width: 560px; display: grid; justify-items: center; text-align: center; gap: 12px; padding-block: clamp(32px, 5vw, 56px); }
.nf-card img { width: 180px; height: 180px; }
.nf-code { font: 700 clamp(56px, 8vw, 88px)/1 var(--head); letter-spacing: -0.04em; color: var(--ultra); }
.nf-text { color: var(--ink-2); font-size: 18px; margin-bottom: 12px; }
</style>
