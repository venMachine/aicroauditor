<template>
  <DocPage :title="t('requisites.title')">
    <h2>{{ t('requisites.individual') }}</h2>
    <dl class="kv">
      <div>
        <dt>{{ t('requisites.full_name') }}</dt>
        <dd>Говорухин Илья Владимирович</dd>
      </div>
      <div>
        <dt>{{ t('requisites.inn') }}</dt>
        <dd class="tnum">482615582704</dd>
      </div>
    </dl>
  </DocPage>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import DocPage from '../components/site/DocPage.vue'

const { t } = useI18n()
</script>
