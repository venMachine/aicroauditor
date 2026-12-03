<template>
  <div class="dashboard">
    <div class="container">
      <div class="dashboard-header">
        <h1>{{ $t('dashboard.title') }}</h1>
        <span class="credits-badge">{{ user?.credits ?? 0 }} {{ $t('dashboard.credits') }}</span>
      </div>

      <p v-if="paymentNotice" class="form-message success">{{ paymentNotice }}</p>

      <div class="card audit-form">
        <h3>{{ $t('dashboard.audit_form.title') }}</h3>
        <form @submit.prevent="runAudit" class="input-group">
          <input
            type="text"
            inputmode="url"
            autocomplete="url"
            v-model="url"
            :placeholder="$t('dashboard.audit_form.placeholder')"
            required
            :disabled="loading"
          />
          <button
            type="submit"
            class="btn btn-primary"
            :disabled="loading || !user?.credits"
          >
            {{ loading ? $t('dashboard.audit_form.starting') : $t('dashboard.audit_form.analyze') }}
          </button>
        </form>

        <p v-if="errorMsg" class="form-message error" role="alert">{{ errorMsg }}</p>
        <p class="hint">{{ $t('dashboard.audit_form.hint') }}</p>

        <p v-if="user && user.credits === 0" class="warning">
          {{ $t('dashboard.audit_form.no_credits') }}
          <router-link to="/pricing">{{ $t('dashboard.audit_form.refill') }}</router-link>
        </p>
      </div>

      <!-- ===== ИСТОРИЯ АУДИТОВ ===== -->
      <div class="history-header">
        <h2 class="history-title">{{ $t('dashboard.history.title') }}</h2>
        <span class="audits-count">{{ $t('dashboard.history.total') }}: {{ audits.length }}</span>
      </div>

      <div v-if="audits.length === 0" class="empty-state">
        <p>{{ $t('dashboard.history.empty') }}</p>
        <p class="hint">{{ $t('dashboard.history.empty_hint') }}</p>
      </div>

      <div v-for="audit in audits" :key="audit._id" class="card audit-item">
        <div class="audit-header">
          <div class="audit-info">
            <a :href="audit.url" target="_blank" rel="noopener noreferrer" class="audit-url">{{ audit.url }}</a>
            <div class="audit-meta">
              <span v-if="audit.status === 'processing'" class="status-pill processing">{{ $t('dashboard.history.status_processing') }}</span>
              <span v-else-if="audit.status === 'failed'" class="status-pill failed">{{ $t('dashboard.history.status_failed') }}</span>
              <span v-else class="audit-score">{{ $t('dashboard.history.score') }}: {{ audit.score ?? '—' }}/100</span>
              <span class="audit-date">{{ formatDate(audit.createdAt) }}</span>
            </div>
          </div>
          <div class="audit-actions">
            <router-link :to="'/audit/' + audit._id" class="btn btn-outline btn-sm">{{ $t('dashboard.history.details') }}</router-link>
            <button
              v-if="audit.status !== 'processing' && audit.status !== 'failed'"
              @click="downloadPDF(audit)"
              class="btn btn-secondary btn-sm"
              :disabled="pdfLoading === audit._id"
            >{{ pdfLoading === audit._id ? '…' : $t('dashboard.history.pdf') }}</button>
            <button
              v-if="audit.status === 'failed'"
              @click="retryAudit(audit)"
              class="btn btn-primary btn-sm"
              :disabled="retrying === audit._id"
            >{{ retrying === audit._id ? '…' : $t('dashboard.history.retry') }}</button>
            <button
              v-if="audit.status !== 'processing'"
              @click="deleteAudit(audit._id)"
              class="btn btn-danger btn-sm"
            >{{ $t('dashboard.history.delete') }}</button>
          </div>
        </div>
      </div>
    </div>
  </div>
  <AuditDemo />
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import axios from 'axios'
import { useStore } from '../store'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import AuditDemo from '@/components/AuditDemo.vue'
import { apiErrorMessage, downloadAuditPdf } from '../api'

const { t, locale } = useI18n()
const store = useStore()
const route = useRoute()
const router = useRouter()
const url = ref('')
const loading = ref(false)
const errorMsg = ref('')
const paymentNotice = ref('')
const pdfLoading = ref(null)
const user = computed(() => store.user)
const audits = computed(() => store.audits)

let pollTimer = null
let unmounted = false

const runAudit = async () => {
  if (!store.token) return router.push('/login')
  errorMsg.value = ''
  if (!url.value.trim()) {
    errorMsg.value = t('dashboard.audit_form.url_required')
    return
  }

  loading.value = true
  try {
    const res = await axios.post('/api/audit/run', { url: url.value.trim(), language: locale.value })
    if (store.user && typeof res.data.credits === 'number') store.user.credits = res.data.credits
    store.fetchAudits().catch(() => {})
    router.push('/audit/' + res.data._id)
  } catch (err) {
    errorMsg.value = apiErrorMessage(err, t)
  } finally {
    loading.value = false
  }
}

// Повтор неудавшегося аудита: кредит за него уже вернулся, новый запуск списывает его же
const retrying = ref(null)
const retryAudit = async (audit) => {
  errorMsg.value = ''
  retrying.value = audit._id
  try {
    const res = await axios.post(`/api/audit/${audit._id}/retry`)
    if (store.user && typeof res.data.credits === 'number') store.user.credits = res.data.credits
    store.fetchAudits().catch(() => {})
    router.push('/audit/' + res.data._id)
  } catch (err) {
    errorMsg.value = t('dashboard.history.retry_error') + ': ' + apiErrorMessage(err, t)
  } finally {
    retrying.value = null
  }
}

const deleteAudit = async (id) => {
  if (!confirm(t('dashboard.history.delete_confirm'))) return
  errorMsg.value = ''
  try {
    await axios.delete(`/api/audit/${id}`)
    await store.fetchAudits()
  } catch (err) {
    errorMsg.value = t('dashboard.history.delete_error') + ': ' + apiErrorMessage(err, t)
  }
}

const downloadPDF = async (audit) => {
  pdfLoading.value = audit._id
  errorMsg.value = ''
  try {
    await downloadAuditPdf(audit._id, locale.value)
  } catch {
    errorMsg.value = t('dashboard.history.pdf_error')
  } finally {
    pdfLoading.value = null
  }
}

const formatDate = (date) => new Date(date).toLocaleString(locale.value === 'ru' ? 'ru-RU' : 'en-US', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
})

// Пока есть аудиты в работе — обновляем список
const schedulePoll = () => {
  clearTimeout(pollTimer)
  if (unmounted || !store.audits.some(a => a.status === 'processing')) return
  pollTimer = setTimeout(async () => {
    try {
      await store.fetchAudits()
      await store.fetchProfile()
    } catch { /* повторим в следующий раз */ }
    schedulePoll()
  }, 5000)
}

// После оплаты ЮKassa кредиты приходят уведомлением с задержкой — несколько раз обновляем профиль
const watchPayment = async () => {
  if (route.query.payment !== 'success') return
  paymentNotice.value = t('dashboard.payment_pending')
  router.replace({ query: {} })
  const before = store.user?.credits ?? 0
  for (let i = 0; i < 10 && !unmounted; i++) {
    await new Promise(r => setTimeout(r, 3000))
    try {
      const profile = await store.fetchProfile()
      if ((profile?.credits ?? 0) > before) {
        paymentNotice.value = t('dashboard.payment_success')
        return
      }
    } catch { /* следующая попытка */ }
  }
  paymentNotice.value = t('dashboard.payment_delayed')
}

onMounted(async () => {
  try {
    await Promise.all([store.fetchProfile(), store.fetchAudits()])
  } catch (err) {
    errorMsg.value = apiErrorMessage(err, t)
  }
  schedulePoll()
  watchPayment()
})

onUnmounted(() => {
  unmounted = true
  clearTimeout(pollTimer)
})
</script>

<style lang="scss" scoped>
.dashboard { padding: 40px 0; }

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 32px;
  flex-wrap: wrap;
  gap: 16px;
}

.credits-badge {
  background: $light;
  padding: 8px 20px;
  border-radius: 24px;
  font-weight: 600;
}

.audit-form {
  margin-bottom: 32px;
  .warning {
    margin-top: 12px;
    color: $danger;
    font-size: 0.9rem;
  }
}

.analyzing-info {
  margin-top: 16px;
  padding: 16px 20px;
  background: $light;
  border-radius: 12px;
  display: flex;
  align-items: flex-start;
  gap: 16px;
  border: 1px solid rgba($primary, 0.15);
}

.spinner {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  border: 4px solid #e9ecef;
  border-top-color: $primary;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-top: 2px;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.analyzing-text {
  flex: 1;
}

.analyzing-title {
  font-weight: 600;
  font-size: 1rem;
  color: $dark;
  margin: 0 0 4px 0;
}

.analyzing-desc {
  font-size: 0.9rem;
  color: $gray;
  margin: 0 0 2px 0;
}

.analyzing-progress {
  font-size: 0.8rem;
  color: $gray;
  margin: 0;
}

.history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  flex-wrap: wrap;
  gap: 8px;
}

.history-title {
  font-size: 1.4rem;
  font-weight: 600;
  margin: 0;
}

.audits-count {
  font-size: 0.85rem;
  color: $gray;
}

.empty-state {
  text-align: center;
  padding: 40px 0;
  color: $gray;
  .hint {
    font-size: 0.9rem;
    margin-top: 4px;
  }
}

.audit-item {
  margin-bottom: 16px;
  padding: 16px 20px;
  transition: $transition;

  &:hover {
    box-shadow: $shadow;
  }
}

.audit-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.audit-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 150px;
}

.audit-url {
  font-weight: 500;
  color: $primary;
  text-decoration: none;
  font-size: 0.95rem;

  &:hover {
    text-decoration: underline;
  }
}

.audit-meta {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}

.audit-score {
  font-weight: 600;
  font-size: 0.9rem;
}

.audit-date {
  font-size: 0.8rem;
  color: $gray;
}

.audit-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.btn-sm {
  padding: 6px 14px;
  font-size: 0.8rem;
  border-radius: 8px;
}

.btn-secondary {
  background: $secondary;
  color: white;
  border: none;
  cursor: pointer;
  transition: $transition;

  &:hover {
    background: darken($secondary, 10%);
    transform: translateY(-2px);
  }
}

.btn-danger {
  background: $danger;
  color: white;
  border: none;
  cursor: pointer;
  transition: $transition;

  &:hover {
    background: darken($danger, 10%);
    transform: translateY(-2px);
  }
}

// ===== ГЛОБАЛЬНЫЙ ОВЕРЛЕЙ =====
.global-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  animation: fadeIn 0.3s ease;
}

.overlay-content {
  background: white;
  padding: 48px 56px;
  border-radius: 20px;
  max-width: 500px;
  width: 90%;
  text-align: center;
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.3);
  animation: slideUp 0.4s ease;
}

.overlay-spinner {
  width: 60px;
  height: 60px;
  margin: 0 auto 20px;
  border: 4px solid #e9ecef;
  border-top-color: #6c5ce7;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.overlay-title {
  font-size: 1.4rem;
  font-weight: 700;
  color: #1a1a2e;
  margin-bottom: 8px;
}

.overlay-desc {
  font-size: 0.95rem;
  color: #636e72;
  margin-bottom: 4px;
}

.overlay-progress {
  font-size: 0.85rem;
  color: #b2bec3;
  margin-bottom: 24px;
}

.overlay-steps {
  text-align: left;
  padding: 0 8px;
}

.step-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid #f0f2f8;
  
  &:last-child {
    border-bottom: none;
  }
  
  .step-icon {
    font-size: 1.2rem;
    width: 28px;
    text-align: center;
    flex-shrink: 0;
    
    &.active {
      animation: pulse 1s ease-in-out infinite;
    }
  }
  
  .step-text {
    font-size: 0.9rem;
    color: #2d3436;
    
    .done & {
      color: #00b894;
    }
    
    .active & {
      color: #6c5ce7;
      font-weight: 600;
    }
  }
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideUp {
  from { 
    opacity: 0;
    transform: translateY(30px);
  }
  to { 
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

@media (max-width: 768px) {
  .dashboard { padding: 20px 12px; }

  .dashboard-header {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    text-align: center;
  }

  .audit-header {
    flex-direction: column;
    align-items: stretch;
  }

  .audit-actions {
    justify-content: flex-start;
  }

  .audit-info {
    align-items: center;
    text-align: center;
  }

  .audit-meta {
    justify-content: center;
  }

  .btn-sm {
    padding: 6px 12px;
    font-size: 0.75rem;
  }

  .analyzing-info {
    flex-direction: column;
    align-items: center;
    text-align: center;
  }
  
  .overlay-content {
    padding: 32px 24px;
  }
  
  .overlay-title {
    font-size: 1.1rem;
  }
  
  .step-item .step-text {
    font-size: 0.8rem;
  }
}

@media (max-width: 480px) {
  .audit-actions {
    flex-direction: column;
  }

  .audit-actions .btn-sm {
    width: 100%;
    text-align: center;
  }
}

.status-pill {
  display: inline-block;
  padding: 2px 10px;
  border-radius: 12px;
  font-size: 0.8rem;
  font-weight: 600;

  &.processing { background: #eef0ff; color: #6c5ce7; }
  &.failed { background: #ffecec; color: #d63031; }
}
</style>
