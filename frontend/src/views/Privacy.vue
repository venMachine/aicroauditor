<template>
  <DocPage :title="t('privacy.title')" :toc="toc">
    <template v-for="s in sections" :key="s">
      <h2 :id="`privacy-${s}`">{{ t(`privacy.${s}`) }}</h2>
      <p>{{ t(`privacy.${s}_text`) }}</p>
    </template>
  </DocPage>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DocPage from '../components/site/DocPage.vue'

const { t } = useI18n()
const sections = ['what_we_collect', 'how_we_use', 'data_security', 'third_party', 'contact']
const toc = computed(() => sections.map(s => ({ id: `privacy-${s}`, label: t(`privacy.${s}`) })))
</script>
