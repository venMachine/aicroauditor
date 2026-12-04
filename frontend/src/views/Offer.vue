<template>
  <DocPage :title="t('offer.title')" :toc="toc">
    <template v-for="(s, i) in sections" :key="s">
      <h2 :id="`offer-${s}`">{{ i + 1 }}. {{ t(`offer.${s}`) }}</h2>
      <p>{{ t(`offer.${s}_text`) }}</p>
    </template>
  </DocPage>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import DocPage from '../components/site/DocPage.vue'

const { t } = useI18n()
const sections = ['general', 'services', 'payment', 'responsibility']
const toc = computed(() => sections.map(s => ({ id: `offer-${s}`, label: t(`offer.${s}`) })))
</script>
