<template>
  <div class="wrap admin-page">
    <p v-if="accessDenied" class="note note-error admin-denied" role="alert">{{ t('admin.no_access') }}</p>

    <template v-else>
      <header class="admin-head">
        <h1 class="page-title">{{ t('admin.title') }}</h1>
        <p class="page-sub">{{ t('admin.subtitle') }}</p>
      </header>

      <div class="admin-tabs" role="tablist" :aria-label="t('admin.tabs_label')">
        <button
          v-for="item in tabs" :key="item" :id="`admin-tab-${item}`" type="button" role="tab"
          :class="['btn', 'btn-sm', activeTab === item ? 'btn-coral' : 'btn-line']"
          :aria-selected="activeTab === item" :aria-controls="`admin-panel-${item}`"
          @click="activeTab = item"
        >{{ t(`admin.tabs.${item}`) }}</button>
      </div>

      <section
        v-show="activeTab === 'users'" id="admin-panel-users" class="admin-tab" role="tabpanel"
        aria-labelledby="admin-tab-users"
      >
        <AdminUsers v-model:selectedIds="selectedIds" @forbidden="accessDenied = true" />
      </section>
      <section
        v-show="activeTab === 'mail'" id="admin-panel-mail" class="admin-tab" role="tabpanel"
        aria-labelledby="admin-tab-mail"
      >
        <AdminMail
          ref="mailTab" :selected-ids="selectedIds" @forbidden="accessDenied = true"
          @clear-selection="selectedIds = []"
        />
      </section>
      <section
        v-show="activeTab === 'promos'" id="admin-panel-promos" class="admin-tab" role="tabpanel"
        aria-labelledby="admin-tab-promos"
      >
        <AdminPromos @forbidden="accessDenied = true" @send-promo="sendPromo" />
      </section>
    </template>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AdminUsers from '../components/admin/AdminUsers.vue'
import AdminMail from '../components/admin/AdminMail.vue'
import AdminPromos from '../components/admin/AdminPromos.vue'

const { t } = useI18n()
const tabs = ['users', 'mail', 'promos']
const activeTab = ref('users')
const selectedIds = ref([])
const accessDenied = ref(false)
const mailTab = ref(null)

// Административные данные не индексируем; прежнюю директиву возвращаем при уходе.
const robotsMeta = typeof document !== 'undefined' ? document.querySelector('meta[name="robots"]') : null
const robotsBefore = robotsMeta?.getAttribute('content')
onMounted(() => robotsMeta?.setAttribute('content', 'noindex, nofollow'))
onUnmounted(() => {
  if (robotsMeta && robotsBefore != null) robotsMeta.setAttribute('content', robotsBefore)
})

const sendPromo = (promo) => {
  activeTab.value = 'mail'
  mailTab.value?.composePromo(promo)
}
</script>

<style scoped>
.admin-page { display: grid; gap: 24px; }
.admin-head { margin-bottom: 8px; }
.admin-denied { margin: 0; }
.admin-tabs { display: flex; flex-wrap: wrap; gap: 12px; }
.admin-tabs .btn[aria-selected='true'] { cursor: default; }
.admin-tab { min-width: 0; }
@media (max-width: 640px) {
  .admin-page { gap: 16px; }
  .admin-head .page-title { font-size: 24px; overflow-wrap: anywhere; }
  .admin-tabs { gap: 8px; }
  .admin-tabs .btn { flex: 1 1 auto; }
}
</style>
