<template>
  <!-- Документ (оферта, политика, реквизиты, контакты): заголовок, оглавление на десктопе, текст в карточке -->
  <div class="wrap doc" :class="{ 'has-toc': toc.length > 1 }">
    <h1 class="page-title doc-title">{{ title }}</h1>
    <nav v-if="toc.length > 1" class="doc-toc" :aria-label="t('doc.toc')">
      <p class="toc-h">{{ t('doc.toc') }}</p>
      <ol>
        <li v-for="item in toc" :key="item.id"><a :href="`#${item.id}`">{{ item.label }}</a></li>
      </ol>
    </nav>
    <article class="panel doc-body">
      <slot />
    </article>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

defineProps({
  title: { type: String, required: true },
  toc: { type: Array, default: () => [] } // [{ id, label }]
})
const { t } = useI18n()
</script>

<style scoped>
.doc { display: grid; gap: 28px; }
.doc.has-toc { grid-template-columns: 240px minmax(0, 760px); column-gap: 48px; align-items: start; }
.doc-title { grid-column: 1 / -1; }
.doc-toc { position: sticky; top: 24px; }
.toc-h { font-weight: 600; font-size: 14px; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; margin-bottom: 12px; }
.doc-toc ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; counter-reset: toc; }
.doc-toc li { counter-increment: toc; }
.doc-toc a { display: flex; gap: 10px; padding: 8px 12px; border-radius: 12px; color: var(--ink-2); text-decoration: none; font-size: 16px; line-height: 1.4; }
.doc-toc a::before { content: counter(toc) '.'; color: var(--ultra); font-weight: 600; }
.doc-toc a:hover { background: var(--white); color: var(--ink); }
.doc-body { max-width: 760px; }

/* Оформление текста документа — для содержимого слота */
.doc .doc-body :deep(h2) { font: 500 clamp(20px, 2vw, 24px)/1.25 var(--head); letter-spacing: -0.01em; margin: 36px 0 12px; scroll-margin-top: 24px; }
.doc .doc-body :deep(h2:first-child) { margin-top: 0; }
.doc-body :deep(p) { color: var(--ink-2); font-size: 17px; line-height: 1.7; white-space: pre-line; overflow-wrap: anywhere; }
.doc-body :deep(.kv) { margin: 0; }
.doc-body :deep(.kv > div) { display: grid; grid-template-columns: minmax(160px, 1fr) 2fr; gap: 6px 24px; padding: 18px 0; border-top: 1px solid var(--line); }
.doc-body :deep(.kv > div:first-child) { border-top: 0; padding-top: 0; }
.doc-body :deep(.kv > div:last-child) { padding-bottom: 0; }
.doc-body :deep(dt) { font-weight: 600; color: var(--ink); }
.doc-body :deep(dd) { margin: 0; color: var(--ink-2); overflow-wrap: anywhere; }
.doc-body :deep(dd a) { color: var(--ultra); font-weight: 600; text-decoration: none; }
.doc-body :deep(dd a:hover) { text-decoration: underline; text-underline-offset: 3px; }

@media (max-width: 960px) {
  .doc.has-toc { grid-template-columns: 1fr; }
  .doc-toc { display: none; }
}
@media (max-width: 560px) {
  .doc { gap: 20px; }
  /* «конфиденциальности» целиком не помещается в 327 px при 30 px */
  .doc-title { font-size: 24px; hyphens: auto; overflow-wrap: anywhere; }
  .doc-body :deep(.kv > div) { grid-template-columns: 1fr; }
}
</style>
