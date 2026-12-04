<template>
  <DocPage :title="t('contacts.title')">
    <dl class="kv">
      <div>
        <dt>{{ t('contacts.email') }}</dt>
        <dd><a href="mailto:govoruxin4@mail.ru">govoruxin4@mail.ru</a></dd>
      </div>
      <div>
        <dt>{{ t('contacts.telegram') }}</dt>
        <dd><a href="https://t.me/IlyaBaracuda" target="_blank" rel="noopener noreferrer">@IlyaBaracuda</a></dd>
      </div>
      <div>
        <dt>{{ t('contacts.response_time') }}</dt>
        <dd>{{ t('contacts.response_time_value') }}</dd>
      </div>
    </dl>
  </DocPage>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import DocPage from '../components/site/DocPage.vue'

const { t } = useI18n()
</script>
