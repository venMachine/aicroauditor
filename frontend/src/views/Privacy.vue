<template>
  <DocPage :title="t('privacy.title')" :toc="toc">
    <template v-for="s in sections" :key="s">
      <h2 :id="`privacy-${s}`">{{ t(`privacy.${s}`) }}</h2>
      <p><template v-for="(part, i) in linkify(t(`privacy.${s}_text`))" :key="i"><a v-if="part.url" :href="part.url" class="link" target="_blank" rel="noopener">{{ part.url }}</a><template v-else>{{ part.text }}</template></template></p>
    </template>
  </DocPage>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DocPage from '../components/site/DocPage.vue'

const { t } = useI18n()
const sections = ['what_we_collect', 'how_we_use', 'analytics', 'mailing', 'data_security', 'third_party', 'contact']
// Адреса в тексте (политика Яндекса и т. п.) показываем ссылками
const linkify = (text) => text.split(/(https:\/\/\S+)/).filter(Boolean).map(x => (x.startsWith('https://') ? { url: x } : { text: x }))
const toc = computed(() => sections.map(s => ({ id: `privacy-${s}`, label: t(`privacy.${s}`) })))
</script>
