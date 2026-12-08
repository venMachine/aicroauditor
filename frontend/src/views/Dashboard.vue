<template>
  <div class="wrap dash">
    <header class="dash-head">
      <h1 class="page-title">{{ t('dashboard.title') }}</h1>
      <p v-if="user?.email" class="page-sub">{{ user.email }}</p>
    </header>

    <p v-if="paymentNotice" class="note note-info" role="status">{{ paymentNotice }}</p>

    <div class="dash-top">
      <!-- Новый аудит -->
      <section class="panel run" aria-labelledby="run-title">
        <h2 id="run-title">{{ t('dashboard.audit_form.title') }}</h2>
        <form class="run-form" @submit.prevent="runAudit">
          <label for="run-url" class="sr-only">{{ t('dashboard.audit_form.label') }}</label>
          <input
            id="run-url" ref="urlInput" v-model="url" class="input" type="text" inputmode="url" autocomplete="url"
            :placeholder="t('dashboard.audit_form.placeholder')" required :disabled="loading"
          />
          <!-- Нет кредитов: главная кнопка — покупка, «Анализировать» серая и неактивная -->
          <button type="submit" :class="['btn', noCredits ? 'btn-off' : 'btn-coral']" :disabled="loading || noCredits">
            {{ loading ? t('dashboard.audit_form.starting') : t('dashboard.audit_form.analyze') }}
          </button>
        </form>
        <p v-if="errorMsg" class="note note-error" role="alert">{{ errorMsg }}</p>
        <div v-if="noCredits" class="no-credits">
          <p>{{ t('dashboard.audit_form.no_credits') }}</p>
          <router-link to="/pricing" class="btn btn-coral">{{ t('dashboard.buy') }}</router-link>
        </div>
        <p class="hint">{{ t('dashboard.audit_form.hint') }}</p>
      </section>

      <!-- Кредиты -->
      <section class="panel credits" aria-labelledby="credits-title">
        <h2 id="credits-title" class="credits-title">{{ t('dashboard.credits_title') }}</h2>
        <p class="credits-num"><b class="tnum">{{ user?.credits ?? 0 }}</b> {{ t('dashboard.credits_word', user?.credits ?? 0) }}</p>
        <p class="hint">{{ t('dashboard.credit_rule') }}</p>
        <router-link v-if="!noCredits" to="/pricing" class="btn btn-line btn-sm">{{ t('dashboard.buy') }}</router-link>
      </section>
    </div>

    <!-- Рассылка -->
    <section class="panel mailing" aria-labelledby="mailing-title">
      <h2 id="mailing-title" class="mailing-title">{{ t('dashboard.mailing.title') }}</h2>
      <label class="consent">
        <input v-model="mailingConsent" class="consent-input" type="checkbox" :disabled="mailingSaving" @change="updateMailingConsent" />
        <span>{{ t('dashboard.mailing.label') }}</span>
      </label>
      <p class="hint">{{ t('dashboard.mailing.hint') }}</p>
      <p v-if="mailingError" class="note note-error" role="alert">{{ mailingError }}</p>
    </section>

    <!-- История аудитов -->
    <section class="panel history" aria-labelledby="history-title">
      <div class="history-head">
        <h2 id="history-title">{{ t('dashboard.history.title') }}</h2>
        <span v-if="audits.length" class="count tnum">{{ t('dashboard.history.total') }}: {{ audits.length }}</span>
      </div>

      <div v-if="audits.length === 0" class="empty">
        <img
          src="/landing/ai/lens-240.webp" srcset="/landing/ai/lens-240.webp 240w, /landing/ai/lens-480.webp 480w"
          sizes="200px" width="200" height="200" alt="" decoding="async"
        />
        <h3>{{ t('dashboard.history.empty') }}</h3>
        <p class="hint">{{ t('dashboard.history.empty_hint') }}</p>
        <button type="button" class="btn btn-coral" @click="focusUrl">{{ t('dashboard.history.first') }}</button>
      </div>

      <ul v-else class="rows">
        <li v-for="audit in audits" :key="audit._id" class="row">
          <div class="row-main">
            <a :href="audit.url" target="_blank" rel="noopener noreferrer" class="row-host">{{ host(audit.url) }}</a>
            <div class="row-meta">
              <span v-if="audit.status === 'processing'" class="pill pill-work">{{ t('dashboard.history.status_processing') }}</span>
              <span v-else-if="audit.status === 'failed'" class="pill pill-fail">{{ t('dashboard.history.status_failed') }}</span>
              <span v-else class="score tnum">{{ t('dashboard.history.score') }}: <b>{{ audit.score ?? '—' }}</b>/100</span>
              <span class="date tnum">{{ formatDate(audit.createdAt) }}</span>
            </div>
          </div>

          <div v-if="confirmId === audit._id" class="row-actions confirm" role="group" :aria-label="t('dashboard.history.delete_confirm')">
            <span class="confirm-text">{{ t('dashboard.history.delete_confirm') }}</span>
            <button type="button" class="btn btn-coral btn-sm" :disabled="deleting" @click="deleteAudit(audit._id)">{{ t('dashboard.history.delete_yes') }}</button>
            <button type="button" class="btn-quiet" @click="confirmId = null">{{ t('dashboard.history.delete_no') }}</button>
          </div>
          <div v-else class="row-actions">
            <button
              v-if="audit.status === 'failed'" type="button" class="btn btn-coral btn-sm"
              :disabled="retrying === audit._id" @click="retryAudit(audit)"
            >{{ retrying === audit._id ? '…' : t('dashboard.history.retry') }}</button>
            <router-link v-else :to="'/audit/' + audit._id" class="btn btn-line btn-sm">{{ t('dashboard.history.details') }}</router-link>
            <button
              v-if="audit.status === 'done'" type="button" class="btn btn-line btn-sm"
              :disabled="pdfLoading === audit._id" @click="downloadPDF(audit)"
            >{{ pdfLoading === audit._id ? '…' : t('dashboard.history.pdf') }}</button>
            <button v-if="audit.status !== 'processing'" type="button" class="btn-quiet" @click="confirmId = audit._id">{{ t('dashboard.history.delete') }}</button>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, computed, nextTick, watch } from 'vue'
import axios from 'axios'
import { useStore } from '../store'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage, downloadAuditPdf } from '../api'
import { reachGoal, reachGoalOnce } from '../metrika'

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
const noCredits = computed(() => !!user.value && !user.value.credits)

const mailingConsent = ref(!!store.user?.marketingConsent)
const mailingSaving = ref(false)
const mailingError = ref('')
watch(() => store.user?.marketingConsent, (value) => {
  if (!mailingSaving.value) mailingConsent.value = !!value
})

const updateMailingConsent = async () => {
  if (mailingSaving.value) return
  const next = mailingConsent.value
  const previous = !!store.user?.marketingConsent
  mailingSaving.value = true
  mailingError.value = ''
  try {
    const res = await axios.patch('/api/auth/consent', { marketingConsent: next })
    mailingConsent.value = !!res.data.marketingConsent
    if (store.user) store.user.marketingConsent = !!res.data.marketingConsent
  } catch (err) {
    mailingConsent.value = previous
    mailingError.value = apiErrorMessage(err, t)
  } finally {
    mailingSaving.value = false
  }
}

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
    reachGoal('audit_start')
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
    reachGoal('audit_start')
    if (store.user && typeof res.data.credits === 'number') store.user.credits = res.data.credits
    store.fetchAudits().catch(() => {})
    router.push('/audit/' + res.data._id)
  } catch (err) {
    errorMsg.value = t('dashboard.history.retry_error') + ': ' + apiErrorMessage(err, t)
  } finally {
    retrying.value = null
  }
}

// «Удалить» — тихая кнопка, подтверждение прямо в строке, без системного окна
const confirmId = ref(null)
const deleting = ref(false)
const deleteAudit = async (id) => {
  errorMsg.value = ''
  deleting.value = true
  try {
    await axios.delete(`/api/audit/${id}`)
    await store.fetchAudits()
    confirmId.value = null
  } catch (err) {
    errorMsg.value = t('dashboard.history.delete_error') + ': ' + apiErrorMessage(err, t)
  } finally {
    deleting.value = false
  }
}

// «Проверить первый сайт»: к полю адреса
const urlInput = ref(null)
const focusUrl = async () => {
  await nextTick()
  urlInput.value?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  urlInput.value?.focus({ preventScroll: true })
}

// В списке — домен и путь без протокола и www
const host = (u) => {
  try {
    const x = new URL(u)
    return x.host.replace(/^www\./, '') + (x.pathname !== '/' ? x.pathname : '')
  } catch {
    return u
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

// После ЮKassa сюда возвращаются и при успехе, и при отмене (return_url один). Смотрим статус
// последнего платежа: уведомление ЮKassa приходит с задержкой, поэтому проверяем несколько раз.
const watchPayment = async () => {
  if (route.query.payment !== 'success') return
  paymentNotice.value = t('dashboard.payment_pending')
  router.replace({ query: {} })
  for (let i = 0; i < 10 && !unmounted; i++) {
    if (i) await new Promise(r => setTimeout(r, 3000))
    try {
      const { data } = await axios.get('/api/payment/history')
      const last = data?.[0]
      if (last?.status === 'succeeded') {
        await store.fetchProfile().catch(() => {})
        paymentNotice.value = t('dashboard.payment_success')
        reachGoalOnce('pay_success', last._id)
        return
      }
      if (last?.status === 'canceled' || last?.status === 'failed') {
        paymentNotice.value = ''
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

<style scoped>
.dash { display: grid; gap: 24px; }
.dash-head { margin-bottom: 8px; }
.dash-head .page-sub { overflow-wrap: anywhere; }
.dash-top { display: grid; grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr); gap: 24px; }

.run { display: grid; gap: 18px; align-content: start; }
.run-form { display: flex; gap: 12px; }
.run-form .input { flex: 1; }
.no-credits { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 20px; color: var(--ink-2); }
.hint { color: var(--muted); font-size: 15px; line-height: 1.5; }

.credits { display: grid; gap: 12px; align-content: start; justify-items: start; }
.credits-title { font: 600 15px/1.2 var(--text) !important; color: var(--muted); letter-spacing: 0; }
.credits-num { display: flex; align-items: baseline; gap: 10px; font: 500 20px/1.2 var(--head); color: var(--ink-2); }
.credits-num b { font: 700 clamp(40px, 4vw, 56px)/1 var(--head); letter-spacing: -0.03em; color: var(--ultra); }
.credits .btn { margin-top: 6px; }

.mailing { display: grid; gap: 12px; }
.mailing-title { font: 600 20px/1.2 var(--head) !important; }
.consent { display: flex; align-items: flex-start; gap: 12px; color: var(--ink-2); font-size: 16px; line-height: 1.5; cursor: pointer; }
.consent-input { appearance: none; position: relative; flex: 0 0 20px; width: 20px; height: 20px; margin: 1px 0 0; border: 1.5px solid var(--line); border-radius: 6px; background: var(--white); cursor: pointer; }
.consent-input:hover { border-color: var(--ultra); }
.consent-input:checked { border-color: var(--ultra); background: var(--ultra); }
.consent-input:checked::after { content: ''; position: absolute; left: 4px; top: 4px; width: 9px; height: 5px; border-left: 2px solid var(--white); border-bottom: 2px solid var(--white); transform: rotate(-45deg); }
.consent-input:focus-visible { outline: 3px solid rgba(47, 47, 228, 0.25); outline-offset: 3px; }
.consent-input:disabled { opacity: .5; cursor: not-allowed; }
.consent:has(.consent-input:disabled) { cursor: not-allowed; }

.history-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 16px; margin-bottom: 12px; }
.count { color: var(--muted); font-size: 15px; white-space: nowrap; }

.empty { display: grid; justify-items: center; text-align: center; gap: 12px; padding: 16px 0 8px; }
.empty img { width: 200px; height: 200px; border-radius: 24px; margin-bottom: 8px; }
.empty h3 { font-size: 22px; }
.empty .hint { max-width: 420px; }
.empty .btn { margin-top: 8px; }

.rows { list-style: none; margin: 0; padding: 0; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 20px 0; border-top: 1px solid var(--line); }
.row:last-child { padding-bottom: 0; }
.row-main { display: grid; gap: 6px; }
.row-host { font: 500 18px/1.3 var(--head); letter-spacing: -0.01em; color: var(--ink); text-decoration: none; overflow-wrap: anywhere; }
.row-host:hover { color: var(--ultra); }
.row-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; color: var(--muted); font-size: 15px; }
.score b { color: var(--ultra); font-weight: 700; }
.pill { padding: 4px 12px; border-radius: 999px; font-size: 14px; font-weight: 600; }
.pill-work { background: rgba(47, 47, 228, 0.1); color: var(--ultra-deep); }
.pill-fail { background: rgba(255, 90, 60, 0.12); color: var(--coral-ink); }

.row-actions { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
.confirm { gap: 12px; }
.confirm-text { font-size: 15px; color: var(--ink-2); }

.sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

@media (max-width: 900px) {
  .dash-top { grid-template-columns: 1fr; }
}
@media (max-width: 640px) {
  .dash { gap: 16px; }
  .dash-top { gap: 16px; }
  .run-form { flex-direction: column; }
  .run-form .input { flex: none; }
  .no-credits .btn { width: 100%; }
  .row { flex-direction: column; align-items: stretch; gap: 14px; }
  .row-actions { flex-wrap: wrap; }
  .confirm { justify-content: flex-start; }
  .confirm-text { flex-basis: 100%; }
}
</style>
