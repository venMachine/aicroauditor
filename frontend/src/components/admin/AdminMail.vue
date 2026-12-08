<template>
  <div class="mail-layout">
    <section class="panel mail-form-panel" aria-labelledby="mail-form-title">
      <h2 id="mail-form-title">{{ t('admin.mail.form_title') }}</h2>
      <form class="mail-form" @submit.prevent="requestSend">
        <fieldset class="choice-group">
          <legend>{{ t('admin.mail.kind_legend') }}</legend>
          <label class="choice">
            <input v-model="kind" type="radio" name="mail-kind" value="marketing" />
            <span>{{ t('admin.mail.kind_marketing') }}</span>
          </label>
          <label class="choice">
            <input v-model="kind" type="radio" name="mail-kind" value="service" />
            <span>{{ t('admin.mail.kind_service') }}</span>
          </label>
        </fieldset>

        <p v-if="kind === 'marketing'" class="note note-info">{{ t('admin.mail.marketing_note') }}</p>
        <p v-else class="note note-error">{{ t('admin.mail.service_note') }}</p>

        <div class="field">
          <label for="mail-subject">{{ t('admin.mail.subject') }}</label>
          <input id="mail-subject" v-model="subject" class="input" type="text" maxlength="200" required />
          <span class="char-count tnum">{{ subject.length }} / 200</span>
        </div>

        <div class="field">
          <label for="mail-body">{{ t('admin.mail.body') }}</label>
          <textarea id="mail-body" v-model="body" class="input mail-body" maxlength="20000" rows="12" required></textarea>
          <div class="field-meta">
            <span>{{ t('admin.mail.body_hint') }}</span>
            <span class="char-count tnum">{{ body.length }} / 20000</span>
          </div>
        </div>

        <p v-if="formError" class="note note-error" role="alert">{{ formError }}</p>
        <p v-if="testSuccess" class="note note-info" role="status">{{ testSuccess }}</p>
        <p v-if="campaignSuccess" class="note note-info" role="status">{{ campaignSuccess }}</p>

        <div class="mail-actions">
          <button type="button" class="btn btn-line" :disabled="previewLoading" @click="previewMail">
            {{ previewLoading ? t('admin.mail.preview_loading') : t('admin.mail.preview') }}
          </button>
          <button type="button" class="btn btn-line" :disabled="testLoading" @click="sendTest">
            {{ testLoading ? t('admin.mail.test_loading') : t('admin.mail.test') }}
          </button>
        </div>

        <div v-if="preview" class="mail-preview">
          <h3>{{ t('admin.mail.preview_title') }}</h3>
          <iframe sandbox="" :srcdoc="preview.html" :title="t('admin.mail.preview_frame')"></iframe>
        </div>

        <fieldset class="choice-group audience-group">
          <legend>{{ t('admin.mail.audience_legend') }}</legend>
          <label class="choice">
            <input v-model="audience" type="radio" name="mail-audience" value="all" />
            <span>{{ t('admin.mail.audience_all') }}</span>
          </label>
          <label class="choice" :class="{ 'is-disabled': !selectedIds.length }">
            <input v-model="audience" type="radio" name="mail-audience" value="selected" :disabled="!selectedIds.length" />
            <span>{{ t('admin.mail.audience_selected', { n: selectedIds.length }) }}</span>
          </label>
        </fieldset>

        <div v-if="selectedIds.length" class="mail-selection">
          <span class="tnum">{{ t('admin.mail.selected', { n: selectedIds.length }) }}</span>
          <button type="button" class="btn-quiet" @click="emit('clear-selection')">{{ t('admin.mail.reset') }}</button>
        </div>

        <button type="submit" class="btn btn-coral" :disabled="sending">
          {{ sending ? t('admin.mail.sending') : t('admin.mail.send') }}
        </button>

        <div v-if="confirmSend" class="mail-confirm note note-info" role="group" :aria-label="t('admin.mail.confirm_label')">
          <p>{{ confirmText }}</p>
          <div class="confirm-actions">
            <button type="button" class="btn btn-coral btn-sm" :disabled="sending" @click="sendCampaign">
              {{ t('admin.mail.confirm_yes') }}
            </button>
            <button type="button" class="btn-quiet" :disabled="sending" @click="confirmSend = false">
              {{ t('admin.common.cancel') }}
            </button>
          </div>
        </div>
      </form>
    </section>

    <section class="panel campaign-panel" aria-labelledby="campaign-title">
      <div class="campaign-head">
        <h2 id="campaign-title">{{ t('admin.mail.journal_title') }}</h2>
        <p v-if="campaignsLoaded" class="campaign-quota tnum">
          {{ t('admin.mail.quota', { sent: quota.sentLast24h, limit: quota.limit }) }}
        </p>
      </div>

      <p v-if="journalError" class="note note-error" role="alert">{{ journalError }}</p>
      <p v-if="campaignsLoading" role="status">{{ t('admin.common.loading') }}</p>
      <p v-else-if="campaignsLoaded && !campaigns.length" class="campaign-empty">{{ t('admin.mail.journal_empty') }}</p>

      <ul v-if="campaigns.length" class="campaign-list">
        <li v-for="campaign in campaigns" :key="campaign.id" class="campaign-item">
          <div class="campaign-main">
            <div class="campaign-title-row">
              <div>
                <h3>{{ campaign.subject }}</h3>
                <p class="campaign-date tnum">{{ formatDate(campaign.createdAt) }}</p>
              </div>
              <span class="status-pill" :class="`status-${campaign.status}`">{{ t(`admin.mail.status.${campaign.status}`) }}</span>
            </div>
            <div class="campaign-meta">
              <span>{{ t(`admin.mail.kind_${campaign.kind}`) }}</span>
              <span class="tnum">{{ t('admin.mail.stats', { sent: campaign.sent, total: campaign.total, failed: campaign.failed, queued: campaign.queued }) }}</span>
            </div>
            <div class="campaign-actions">
              <button
                v-if="campaign.status === 'sending'" type="button" class="btn btn-line btn-sm"
                :disabled="cancelingId === campaign.id" @click="cancelCampaign(campaign.id)"
              >{{ cancelingId === campaign.id ? t('admin.mail.stopping') : t('admin.mail.stop') }}</button>
              <button type="button" class="btn-quiet" @click="toggleLog(campaign.id)">
                {{ openLogId === campaign.id ? t('admin.mail.hide') : t('admin.mail.details') }}
              </button>
            </div>
          </div>

          <div v-if="openLogId === campaign.id" class="campaign-log">
            <p v-if="logLoading" role="status">{{ t('admin.common.loading') }}</p>
            <p v-else-if="logError" class="note note-error" role="alert">{{ logError }}</p>
            <p v-else-if="!logs.length">{{ t('admin.mail.log_empty') }}</p>
            <div v-else class="log-scroll" tabindex="0" role="region" :aria-label="t('admin.mail.log_title')">
              <table>
                <thead>
                  <tr>
                    <th scope="col">{{ t('admin.mail.log_email') }}</th>
                    <th scope="col">{{ t('admin.mail.log_status') }}</th>
                    <th scope="col">{{ t('admin.mail.log_error') }}</th>
                    <th scope="col">{{ t('admin.mail.log_sent_at') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(entry, index) in logs" :key="`${entry.email}-${entry.sentAt || index}`">
                    <td>{{ entry.email }}</td>
                    <td>{{ t(`admin.mail.log_statuses.${entry.status}`) }}</td>
                    <td>{{ entry.error || '—' }}</td>
                    <td class="tnum">{{ formatDate(entry.sentAt) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import axios from 'axios'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '../../api'

const props = defineProps({
  selectedIds: { type: Array, default: () => [] }
})
const emit = defineEmits(['forbidden', 'clear-selection'])
const { t, te, locale } = useI18n()

const kind = ref('marketing')
const subject = ref('')
const body = ref('')
const audience = ref('all')
const preview = ref(null)
const previewLoading = ref(false)
const testLoading = ref(false)
const sending = ref(false)
const confirmSend = ref(false)
const formError = ref('')
const testSuccess = ref('')
const campaignSuccess = ref('')

const campaigns = ref([])
const quota = ref({ sentLast24h: 0, limit: 300 })
const campaignsLoaded = ref(false)
const campaignsLoading = ref(false)
const journalError = ref('')
const cancelingId = ref(null)
const openLogId = ref(null)
const logs = ref([])
const logLoading = ref(false)
const logError = ref('')

let pollTimer = null
let campaignSerial = 0
let logSerial = 0
let unmounted = false

const errorText = (err) => {
  if (err?.response?.status === 403) {
    emit('forbidden')
    return ''
  }
  const code = err?.response?.data?.code
  const key = `admin.errors.${code}`
  return code && te(key) ? t(key) : apiErrorMessage(err, t)
}

const mailPayload = () => ({ subject: subject.value.trim(), body: body.value.trim(), kind: kind.value })
const validateMail = () => {
  const data = mailPayload()
  if (!data.subject || data.subject.length > 200 || !data.body || data.body.length > 20000) {
    formError.value = t('admin.errors.mail_bad_input')
    return false
  }
  return true
}

const previewMail = async () => {
  formError.value = ''
  testSuccess.value = ''
  campaignSuccess.value = ''
  if (!validateMail()) return
  previewLoading.value = true
  try {
    const { data } = await axios.post('/api/admin/mail/preview', mailPayload())
    preview.value = data
  } catch (err) {
    formError.value = errorText(err)
  } finally {
    previewLoading.value = false
  }
}

const sendTest = async () => {
  formError.value = ''
  testSuccess.value = ''
  campaignSuccess.value = ''
  if (!validateMail()) return
  testLoading.value = true
  try {
    const { data } = await axios.post('/api/admin/mail/test', mailPayload())
    testSuccess.value = t('admin.mail.test_sent', { to: data.to })
  } catch (err) {
    formError.value = errorText(err)
  } finally {
    testLoading.value = false
  }
}

const confirmText = computed(() => t('admin.mail.confirm', {
  subject: subject.value.trim(),
  audience: audience.value === 'all'
    ? t('admin.mail.audience_all_confirm')
    : t('admin.mail.audience_selected_confirm', { n: props.selectedIds.length })
}))

const requestSend = () => {
  formError.value = ''
  campaignSuccess.value = ''
  testSuccess.value = ''
  if (!validateMail()) return
  if (audience.value === 'selected' && !props.selectedIds.length) {
    formError.value = t('admin.errors.mail_bad_audience')
    return
  }
  confirmSend.value = true
}

const sendCampaign = async () => {
  if (sending.value || !validateMail()) return
  sending.value = true
  formError.value = ''
  try {
    const data = mailPayload()
    const payload = { ...data, audience: audience.value }
    if (audience.value === 'selected') payload.userIds = [...props.selectedIds]
    const response = await axios.post('/api/admin/mail/campaigns', payload)
    campaignSuccess.value = t('admin.mail.queued', { total: response.data.total, skipped: response.data.skipped })
    confirmSend.value = false
    await loadCampaigns({ background: true })
  } catch (err) {
    formError.value = errorText(err)
  } finally {
    sending.value = false
  }
}

const schedulePoll = () => {
  clearTimeout(pollTimer)
  if (unmounted || !campaigns.value.some(campaign => campaign.status === 'sending')) return
  pollTimer = setTimeout(() => loadCampaigns({ background: true }), 10000)
}

const loadCampaigns = async ({ background = false } = {}) => {
  const serial = ++campaignSerial
  clearTimeout(pollTimer)
  if (!background && !campaignsLoaded.value) campaignsLoading.value = true
  journalError.value = ''
  try {
    const { data } = await axios.get('/api/admin/mail/campaigns')
    if (serial !== campaignSerial || unmounted) return
    campaigns.value = data.items || []
    quota.value = data.quota || quota.value
    campaignsLoaded.value = true
  } catch (err) {
    if (serial === campaignSerial && !unmounted) journalError.value = errorText(err)
  } finally {
    if (serial === campaignSerial && !unmounted) {
      campaignsLoading.value = false
      schedulePoll()
    }
  }
}

const cancelCampaign = async (id) => {
  cancelingId.value = id
  journalError.value = ''
  try {
    await axios.post(`/api/admin/mail/campaigns/${id}/cancel`)
    await loadCampaigns({ background: true })
  } catch (err) {
    journalError.value = errorText(err)
  } finally {
    cancelingId.value = null
  }
}

const toggleLog = async (id) => {
  if (openLogId.value === id) {
    openLogId.value = null
    logSerial += 1
    return
  }
  openLogId.value = id
  logs.value = []
  logError.value = ''
  logLoading.value = true
  const serial = ++logSerial
  try {
    const { data } = await axios.get(`/api/admin/mail/campaigns/${id}/log`)
    if (serial === logSerial && !unmounted) logs.value = data || []
  } catch (err) {
    if (serial === logSerial && !unmounted) logError.value = errorText(err)
  } finally {
    if (serial === logSerial && !unmounted) logLoading.value = false
  }
}

watch([subject, body, kind], () => {
  preview.value = null
  confirmSend.value = false
  formError.value = ''
  testSuccess.value = ''
  campaignSuccess.value = ''
})
watch(() => props.selectedIds.length, (count) => {
  if (!count && audience.value === 'selected') audience.value = 'all'
  confirmSend.value = false
})
watch(audience, () => { confirmSend.value = false })

const formatDate = (value) => {
  if (!value) return '—'
  return new Date(value).toLocaleString(locale.value === 'ru' ? 'ru-RU' : 'en-US', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })
}

// Кнопка у промокода заполняет спокойный рекламный черновик, отправка остаётся за администратором.
const composePromo = (promo) => {
  kind.value = 'marketing'
  subject.value = t('admin.mail.promo_subject', { percent: promo.percent })
  const params = { code: promo.code, percent: promo.percent }
  let key = 'admin.mail.promo_body'
  if (promo.endsAt) {
    key = 'admin.mail.promo_body_until'
    params.date = new Date(promo.endsAt).toLocaleDateString(locale.value === 'ru' ? 'ru-RU' : 'en-US')
  } else if (promo.startsAt) {
    key = 'admin.mail.promo_body_from'
    params.date = new Date(promo.startsAt).toLocaleDateString(locale.value === 'ru' ? 'ru-RU' : 'en-US')
  }
  body.value = t(key, params)
  preview.value = null
  formError.value = ''
  testSuccess.value = ''
  campaignSuccess.value = ''
  confirmSend.value = false
}

defineExpose({ composePromo })

onMounted(() => loadCampaigns())
onUnmounted(() => {
  unmounted = true
  campaignSerial += 1
  logSerial += 1
  clearTimeout(pollTimer)
})
</script>

<style scoped>
.mail-layout { display: grid; gap: 24px; }
.mail-form-panel, .campaign-panel { display: grid; gap: 22px; align-content: start; }
.mail-form { display: grid; gap: 20px; }
.choice-group { display: flex; flex-wrap: wrap; gap: 12px 24px; margin: 0; padding: 0; border: 0; }
.choice-group legend { width: 100%; margin-bottom: 10px; padding: 0; color: var(--ink-2); font-size: 15px; font-weight: 600; }
.choice { display: inline-flex; align-items: center; gap: 9px; color: var(--ink-2); cursor: pointer; }
.choice input { width: 18px; height: 18px; margin: 0; accent-color: var(--ultra); cursor: pointer; }
.choice.is-disabled { opacity: .5; cursor: not-allowed; }
.choice.is-disabled input { cursor: not-allowed; }
.char-count { justify-self: end; color: var(--muted); font-size: 13px; }
.field-meta { display: flex; justify-content: space-between; align-items: start; gap: 16px; color: var(--muted); font-size: 13px; }
.field-meta .char-count { flex-shrink: 0; }
.mail-body { height: auto; min-height: 240px; padding: 16px 18px; line-height: 1.55; resize: vertical; }
.mail-actions, .confirm-actions { display: flex; flex-wrap: wrap; gap: 12px; }
.mail-preview { display: grid; gap: 12px; }
.mail-preview h3 { font: 500 18px/1.3 var(--head); }
.mail-preview iframe { display: block; width: 100%; height: 500px; border: 1px solid var(--line); border-radius: 16px; background: var(--white); }
.audience-group { padding-top: 4px; }
.mail-selection { display: flex; align-items: center; gap: 16px; color: var(--ink-2); font-size: 15px; }
.mail-form > .btn-coral { justify-self: start; }
.mail-confirm { display: grid; gap: 14px; }
.campaign-head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 8px 20px; }
.campaign-quota { color: var(--muted); font-size: 15px; }
.campaign-empty { color: var(--muted); }
.campaign-list { display: grid; gap: 0; margin: 0; padding: 0; list-style: none; }
.campaign-item { padding: 20px 0; border-top: 1px solid var(--line); }
.campaign-item:first-child { padding-top: 0; border-top: 0; }
.campaign-item:last-child { padding-bottom: 0; }
.campaign-main { display: grid; gap: 12px; }
.campaign-title-row { display: flex; justify-content: space-between; align-items: start; gap: 16px; }
.campaign-title-row h3 { overflow-wrap: anywhere; }
.campaign-date { margin-top: 5px; color: var(--muted); font-size: 14px; }
.status-pill { flex-shrink: 0; padding: 4px 12px; border-radius: 999px; background: var(--mist); color: var(--ink-2); font-size: 13px; font-weight: 600; }
.status-sending { background: rgba(47, 47, 228, .1); color: var(--ultra-deep); }
.status-canceled { background: rgba(255, 90, 60, .12); color: var(--coral-ink); }
.campaign-meta { display: flex; flex-wrap: wrap; gap: 6px 20px; color: var(--muted); font-size: 14px; }
.campaign-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 12px; }
.campaign-log { margin-top: 16px; padding: 16px; border-radius: 16px; background: var(--mist); font-size: 14px; }
.log-scroll { position: relative; max-width: 100%; overflow-x: auto; }
.log-scroll table { width: 100%; min-width: 650px; border-collapse: collapse; }
.log-scroll th, .log-scroll td { padding: 8px 10px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; }
.log-scroll th { color: var(--muted); font-size: 12px; }
.log-scroll td { overflow-wrap: anywhere; }
@media (max-width: 640px) {
  .mail-layout { gap: 16px; }
  .mail-actions { flex-direction: column; align-items: stretch; }
  .mail-actions .btn, .mail-form > .btn-coral { width: 100%; }
  .field-meta { flex-direction: column; gap: 4px; }
  .field-meta .char-count { align-self: flex-end; }
  .campaign-title-row { flex-direction: column; }
  .status-pill { align-self: flex-start; }
}
</style>
