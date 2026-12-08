<template>
  <section class="panel users-panel" aria-labelledby="admin-users-title">
    <h2 id="admin-users-title" class="sr-only">{{ t('admin.tabs.users') }}</h2>

    <div class="users-toolbar">
      <div class="field users-search">
        <label for="admin-users-search">{{ t('admin.users.search_label') }}</label>
        <input
          id="admin-users-search" v-model="search" class="input" type="search" maxlength="100"
          :placeholder="t('admin.users.search_placeholder')" autocomplete="off"
        />
      </div>
      <button type="button" class="btn btn-line" :disabled="csvLoading" @click="downloadCsv">
        {{ csvLoading ? t('admin.users.csv_loading') : t('admin.users.download_csv') }}
      </button>
    </div>

    <div class="selection-bar">
      <span class="tnum">{{ t('admin.users.selected', { n: selectedIds.length }) }}</span>
      <button v-if="selectedIds.length" type="button" class="btn-quiet" @click="clearSelection">
        {{ t('admin.users.reset') }}
      </button>
    </div>

    <p v-if="error" class="note note-error" role="alert">{{ error }}</p>
    <p v-if="loading" class="users-state" role="status">{{ t('admin.common.loading') }}</p>
    <p v-else-if="!items.length" class="users-state">{{ t('admin.users.empty') }}</p>

    <div v-if="items.length" class="table-scroll" tabindex="0" role="region" :aria-label="t('admin.users.table_label')">
      <table class="admin-table">
        <thead>
          <tr>
            <th scope="col"><span class="sr-only">{{ t('admin.users.select_column') }}</span></th>
            <th scope="col">{{ t('admin.users.email') }}</th>
            <th scope="col">{{ t('admin.users.name') }}</th>
            <th scope="col">{{ t('admin.users.via') }}</th>
            <th scope="col">{{ t('admin.users.registered') }}</th>
            <th scope="col">{{ t('admin.users.credits') }}</th>
            <th scope="col">{{ t('admin.users.audits') }}</th>
            <th scope="col">{{ t('admin.users.payments') }}</th>
            <th scope="col">{{ t('admin.users.consent') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="user in items" :key="user.id">
            <td>
              <input
                class="row-check" type="checkbox" :checked="selectedSet.has(String(user.id))"
                :aria-label="t('admin.users.select_user', { email: user.email })"
                @change="toggleUser(user.id, $event.target.checked)"
              />
            </td>
            <td class="email-cell">{{ user.email }}</td>
            <td>{{ user.name || '—' }}</td>
            <td>{{ t(`admin.users.via_${user.via}`) }}</td>
            <td class="tnum date-cell">{{ formatDate(user.createdAt) }}</td>
            <td class="tnum">
              {{ formatNumber(user.credits) }}
              <small v-if="user.freeCreditsLeft > 0">{{ t('admin.users.free_credits', { n: formatNumber(user.freeCreditsLeft) }) }}</small>
            </td>
            <td class="tnum">{{ formatNumber(user.audits) }}</td>
            <td class="tnum">
              {{ formatNumber(user.paymentsCount) }}
              <small>{{ formatMoney(user.paymentsSum) }}</small>
            </td>
            <td :class="{ 'is-unsubscribed': user.unsubscribed }">{{ consentLabel(user) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pagination">
      <button type="button" class="btn btn-line btn-sm" :disabled="page <= 1 || loading" @click="goToPage(page - 1)">
        {{ t('admin.users.previous') }}
      </button>
      <span class="tnum">{{ t('admin.users.page_of', { page, total: totalPages }) }}</span>
      <button type="button" class="btn btn-line btn-sm" :disabled="page >= totalPages || loading" @click="goToPage(page + 1)">
        {{ t('admin.users.next') }}
      </button>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import axios from 'axios'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '../../api'

const props = defineProps({
  selectedIds: { type: Array, default: () => [] }
})
const emit = defineEmits(['update:selectedIds', 'forbidden'])
const { t } = useI18n()

const items = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(50)
const search = ref('')
const loading = ref(false)
const csvLoading = ref(false)
const error = ref('')
const selectedSet = computed(() => new Set(props.selectedIds.map(String)))
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))

let searchTimer = null
let requestSerial = 0
let unmounted = false

const errorText = (err) => {
  if (err?.response?.status === 403) {
    emit('forbidden')
    return ''
  }
  return apiErrorMessage(err, t)
}

const loadUsers = async () => {
  const serial = ++requestSerial
  loading.value = true
  error.value = ''
  try {
    const { data } = await axios.get('/api/admin/users', {
      params: { q: search.value.trim(), page: page.value }
    })
    if (serial !== requestSerial || unmounted) return
    items.value = data.items || []
    total.value = data.total || 0
    page.value = data.page || page.value
    pageSize.value = data.pageSize || pageSize.value
  } catch (err) {
    if (serial === requestSerial && !unmounted) error.value = errorText(err)
  } finally {
    if (serial === requestSerial && !unmounted) loading.value = false
  }
}

const goToPage = (value) => {
  if (value < 1 || value > totalPages.value || value === page.value) return
  page.value = value
  loadUsers()
}

watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    page.value = 1
    loadUsers()
  }, 300)
})

const toggleUser = (id, checked) => {
  const next = new Set(selectedSet.value)
  if (checked) next.add(String(id))
  else next.delete(String(id))
  emit('update:selectedIds', [...next])
}

const clearSelection = () => emit('update:selectedIds', [])

const downloadCsv = async () => {
  csvLoading.value = true
  error.value = ''
  try {
    const response = await axios.get('/api/admin/users.csv', {
      params: { q: search.value.trim() }, responseType: 'blob'
    })
    const url = URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `users-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  } catch (err) {
    error.value = errorText(err)
  } finally {
    csvLoading.value = false
  }
}

const formatNumber = (value) => new Intl.NumberFormat('ru-RU').format(Number(value) || 0)
const formatMoney = (value) => `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(Number(value) || 0)} ₽`
const formatDate = (value) => {
  if (!value) return '—'
  return new Date(value).toLocaleString('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })
}
const consentLabel = (user) => {
  if (user.unsubscribed) return t('admin.users.unsubscribed')
  return user.marketingConsent ? t('admin.users.consent_yes') : t('admin.users.consent_no')
}

onMounted(loadUsers)
onUnmounted(() => {
  unmounted = true
  requestSerial += 1
  clearTimeout(searchTimer)
})
</script>

<style scoped>
.users-panel { display: grid; gap: 20px; }
.users-toolbar { display: flex; align-items: end; gap: 16px; }
.users-search { flex: 1; max-width: 560px; }
.users-toolbar > .btn { flex-shrink: 0; }
.selection-bar { display: flex; align-items: center; gap: 16px; color: var(--ink-2); font-size: 15px; }
.users-state { color: var(--muted); }
.table-scroll { position: relative; max-width: 100%; overflow-x: auto; overscroll-behavior-x: contain; border-radius: 12px; }
.admin-table { width: 100%; min-width: 1180px; border-collapse: collapse; font-size: 14px; line-height: 1.45; }
.admin-table th { padding: 12px 10px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: 13px; font-weight: 600; text-align: left; white-space: nowrap; }
.admin-table td { padding: 14px 10px; border-bottom: 1px solid var(--line); color: var(--ink-2); vertical-align: top; }
.admin-table tbody tr:last-child td { border-bottom: 0; }
.admin-table th:first-child, .admin-table td:first-child { padding-left: 4px; width: 34px; }
.admin-table small { display: block; margin-top: 4px; color: var(--muted); white-space: nowrap; }
.email-cell { max-width: 250px; overflow-wrap: anywhere; color: var(--ink) !important; font-weight: 600; }
.date-cell { white-space: nowrap; }
.row-check { width: 18px; height: 18px; margin: 2px 0 0; accent-color: var(--ultra); cursor: pointer; }
.is-unsubscribed { color: var(--coral-ink) !important; }
.pagination { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 16px; color: var(--muted); font-size: 15px; }
.sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (max-width: 640px) {
  .users-toolbar { align-items: stretch; flex-direction: column; }
  .users-search { max-width: none; }
  .users-toolbar > .btn { align-self: flex-start; }
  .pagination { justify-content: space-between; gap: 10px; }
}
</style>
