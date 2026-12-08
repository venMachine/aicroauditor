<template>
  <div class="promos-layout">
    <section class="panel promo-create" aria-labelledby="promo-create-title">
      <h2 id="promo-create-title">{{ t('admin.promos.create_title') }}</h2>
      <form class="promo-form" @submit.prevent="createPromo">
        <div class="field">
          <label for="promo-code">{{ t('admin.promos.code') }}</label>
          <input
            id="promo-code" v-model="form.code" class="input promo-code-input" type="text"
            minlength="3" maxlength="32" pattern="[A-Z0-9_-]{3,32}" required autocomplete="off"
          />
          <span class="field-hint">{{ t('admin.promos.code_hint') }}</span>
        </div>

        <div class="field">
          <label for="promo-percent">{{ t('admin.promos.percent') }}</label>
          <select id="promo-percent" v-model.number="form.percent" class="input">
            <option v-for="percent in [10, 20, 30]" :key="percent" :value="percent">{{ percent }} %</option>
          </select>
        </div>

        <div class="field">
          <label for="promo-starts">{{ t('admin.promos.starts_at') }}</label>
          <input id="promo-starts" v-model="form.startsAt" class="input" type="datetime-local" />
        </div>

        <div class="field">
          <label for="promo-ends">{{ t('admin.promos.ends_at') }}</label>
          <input id="promo-ends" v-model="form.endsAt" class="input" type="datetime-local" />
        </div>

        <div class="field">
          <label for="promo-max-uses">{{ t('admin.promos.max_uses') }}</label>
          <input id="promo-max-uses" v-model="form.maxUses" class="input" type="number" min="1" max="1000000" step="1" :placeholder="t('admin.promos.no_limit')" />
        </div>

        <div class="field">
          <label for="promo-max-user">{{ t('admin.promos.max_uses_per_user') }}</label>
          <input id="promo-max-user" v-model.number="form.maxUsesPerUser" class="input" type="number" min="1" max="1000000" step="1" required />
        </div>

        <label class="promo-active">
          <input v-model="form.active" type="checkbox" />
          <span>{{ t('admin.promos.active') }}</span>
        </label>

        <p v-if="error" class="note note-error promo-message" role="alert">{{ error }}</p>
        <p v-if="success" class="note note-info promo-message" role="status">{{ success }}</p>

        <button type="submit" class="btn btn-coral" :disabled="creating">
          {{ creating ? t('admin.promos.creating') : t('admin.promos.create') }}
        </button>
      </form>
    </section>

    <section class="panel promo-list" aria-labelledby="promo-list-title">
      <h2 id="promo-list-title">{{ t('admin.promos.list_title') }}</h2>
      <p v-if="listError" class="note note-error" role="alert">{{ listError }}</p>
      <p v-if="loading" role="status">{{ t('admin.common.loading') }}</p>
      <p v-else-if="loaded && !promos.length" class="promo-empty">{{ t('admin.promos.empty') }}</p>

      <div v-if="promos.length" class="promo-table-scroll" tabindex="0" role="region" :aria-label="t('admin.promos.list_title')">
        <table class="promo-table">
          <thead>
            <tr>
              <th scope="col">{{ t('admin.promos.code') }}</th>
              <th scope="col">{{ t('admin.promos.percent') }}</th>
              <th scope="col">{{ t('admin.promos.term') }}</th>
              <th scope="col">{{ t('admin.promos.max_uses') }}</th>
              <th scope="col">{{ t('admin.promos.max_uses_per_user') }}</th>
              <th scope="col">{{ t('admin.promos.used') }}</th>
              <th scope="col">{{ t('admin.promos.revenue') }}</th>
              <th scope="col">{{ t('admin.promos.discount_given') }}</th>
              <th scope="col">{{ t('admin.promos.pending') }}</th>
              <th scope="col">{{ t('admin.promos.state') }}</th>
              <th scope="col"><span class="sr-only">{{ t('admin.promos.actions') }}</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="promo in promos" :key="promo.id">
              <td class="promo-code">{{ promo.code }}</td>
              <td class="tnum">{{ promo.percent }} %</td>
              <td class="tnum promo-term">{{ termLabel(promo) }}</td>
              <td class="tnum">{{ promo.maxUses == null ? t('admin.promos.no_limit') : formatNumber(promo.maxUses) }}</td>
              <td class="tnum">{{ formatNumber(promo.maxUsesPerUser) }}</td>
              <td class="tnum">{{ t('admin.promos.used_value', { used: formatNumber(promo.used), max: promo.maxUses == null ? t('admin.promos.no_limit') : formatNumber(promo.maxUses) }) }}</td>
              <td class="tnum money-cell">{{ formatMoney(promo.revenue) }}</td>
              <td class="tnum money-cell">{{ formatMoney(promo.discountGiven) }}</td>
              <td class="tnum">{{ formatNumber(promo.pending) }}</td>
              <td>
                <button
                  type="button" class="promo-toggle" :class="{ 'is-on': promo.active }" role="switch"
                  :aria-checked="promo.active" :aria-label="t('admin.promos.toggle', { code: promo.code })"
                  :disabled="togglingId === promo.id" @click="togglePromo(promo)"
                >
                  <span class="toggle-track" aria-hidden="true"><span></span></span>
                  <span>{{ promo.active ? t('admin.promos.on') : t('admin.promos.off') }}</span>
                </button>
              </td>
              <td><button type="button" class="btn btn-line btn-sm" @click="emit('send-promo', promo)">{{ t('admin.promos.send_mail') }}</button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import axios from 'axios'
import { useI18n } from 'vue-i18n'
import { apiErrorMessage } from '../../api'

const emit = defineEmits(['forbidden', 'send-promo'])
const { t, te, locale } = useI18n()

const form = reactive({
  code: '', percent: 10, startsAt: '', endsAt: '', maxUses: '', maxUsesPerUser: 1, active: true
})
const promos = ref([])
const loading = ref(false)
const loaded = ref(false)
const creating = ref(false)
const togglingId = ref(null)
const error = ref('')
const listError = ref('')
const success = ref('')
let requestSerial = 0
let unmounted = false

watch(() => form.code, (value) => {
  const upper = value.toUpperCase()
  if (value !== upper) form.code = upper
})

const errorText = (err) => {
  if (err?.response?.status === 403) {
    emit('forbidden')
    return ''
  }
  const code = err?.response?.data?.code
  const key = `admin.errors.${code}`
  return code && te(key) ? t(key) : apiErrorMessage(err, t)
}

const loadPromos = async () => {
  const serial = ++requestSerial
  if (!loaded.value) loading.value = true
  listError.value = ''
  try {
    const { data } = await axios.get('/api/admin/promos')
    if (serial !== requestSerial || unmounted) return
    promos.value = data || []
    loaded.value = true
  } catch (err) {
    if (serial === requestSerial && !unmounted) listError.value = errorText(err)
  } finally {
    if (serial === requestSerial && !unmounted) loading.value = false
  }
}

const createPromo = async () => {
  error.value = ''
  success.value = ''
  const startsAt = form.startsAt ? new Date(form.startsAt) : null
  const endsAt = form.endsAt ? new Date(form.endsAt) : null
  const maxUses = form.maxUses === '' ? null : Number(form.maxUses)
  const maxUsesPerUser = Number(form.maxUsesPerUser)
  const validLimit = value => value === null || (Number.isInteger(value) && value >= 1 && value <= 1000000)
  if (!/^[A-Z0-9_-]{3,32}$/.test(form.code) || ![10, 20, 30].includes(form.percent) ||
      (startsAt && Number.isNaN(startsAt.getTime())) || (endsAt && Number.isNaN(endsAt.getTime())) ||
      (startsAt && endsAt && endsAt <= startsAt) || !validLimit(maxUses) || !validLimit(maxUsesPerUser) || maxUsesPerUser === null) {
    error.value = t('admin.errors.promo_bad_input')
    return
  }

  creating.value = true
  try {
    const { data } = await axios.post('/api/admin/promos', {
      code: form.code,
      percent: form.percent,
      startsAt: startsAt ? startsAt.toISOString() : null,
      endsAt: endsAt ? endsAt.toISOString() : null,
      maxUses,
      maxUsesPerUser,
      active: form.active
    })
    success.value = t('admin.promos.created', { code: data.code })
    form.code = ''
    await loadPromos()
  } catch (err) {
    error.value = errorText(err)
  } finally {
    creating.value = false
  }
}

const togglePromo = async (promo) => {
  togglingId.value = promo.id
  listError.value = ''
  try {
    const { data } = await axios.patch(`/api/admin/promos/${promo.id}`, { active: !promo.active })
    promo.active = data.active
  } catch (err) {
    listError.value = errorText(err)
  } finally {
    togglingId.value = null
  }
}

const formatNumber = value => new Intl.NumberFormat('ru-RU').format(Number(value) || 0)
const formatMoney = value => `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(Number(value) || 0)} ₽`
const formatDate = value => new Date(value).toLocaleString(locale.value === 'ru' ? 'ru-RU' : 'en-US', {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
})
const termLabel = (promo) => {
  if (!promo.startsAt && !promo.endsAt) return t('admin.promos.no_term')
  if (promo.startsAt && promo.endsAt) return `${formatDate(promo.startsAt)} — ${formatDate(promo.endsAt)}`
  return promo.startsAt
    ? t('admin.promos.from', { date: formatDate(promo.startsAt) })
    : t('admin.promos.until', { date: formatDate(promo.endsAt) })
}

onMounted(loadPromos)
onUnmounted(() => {
  unmounted = true
  requestSerial += 1
})
</script>

<style scoped>
.promos-layout { display: grid; gap: 24px; }
.promo-create, .promo-list { display: grid; gap: 22px; align-content: start; }
.promo-form { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 20px; align-items: start; }
.promo-code-input { text-transform: uppercase; }
.field-hint { color: var(--muted); font-size: 13px; }
.promo-active { display: inline-flex; align-items: center; align-self: center; gap: 10px; min-height: 54px; color: var(--ink-2); font-weight: 600; cursor: pointer; }
.promo-active input { width: 19px; height: 19px; margin: 0; accent-color: var(--ultra); cursor: pointer; }
.promo-message { grid-column: 1 / -1; }
.promo-form > .btn { justify-self: start; }
.promo-empty { color: var(--muted); }
.promo-table-scroll { position: relative; max-width: 100%; overflow-x: auto; overscroll-behavior-x: contain; border-radius: 12px; }
.promo-table { width: 100%; min-width: 1560px; border-collapse: collapse; font-size: 14px; line-height: 1.45; }
.promo-table th { padding: 12px 10px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: 13px; font-weight: 600; text-align: left; white-space: nowrap; }
.promo-table td { padding: 14px 10px; border-bottom: 1px solid var(--line); color: var(--ink-2); vertical-align: middle; }
.promo-table tbody tr:last-child td { border-bottom: 0; }
.promo-table th:first-child, .promo-table td:first-child { padding-left: 4px; }
.promo-code { color: var(--ink) !important; font-weight: 700; letter-spacing: .04em; }
.promo-term { min-width: 245px; }
.money-cell { white-space: nowrap; }
.promo-toggle { display: inline-flex; align-items: center; gap: 8px; padding: 4px 0; border: 0; background: none; color: var(--muted); font: 500 14px/1 var(--text); cursor: pointer; }
.promo-toggle:disabled { opacity: .5; cursor: wait; }
.toggle-track { position: relative; width: 36px; height: 22px; border-radius: 999px; background: #c8ccdf; transition: background .15s; }
.toggle-track span { position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: var(--white); transition: transform .15s; }
.promo-toggle.is-on { color: var(--ultra-deep); }
.promo-toggle.is-on .toggle-track { background: var(--ultra); }
.promo-toggle.is-on .toggle-track span { transform: translateX(14px); }
.sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (max-width: 1000px) {
  .promo-form { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 640px) {
  .promos-layout { gap: 16px; }
  .promo-form { grid-template-columns: 1fr; }
  .promo-message { grid-column: auto; }
  .promo-form > .btn { width: 100%; }
}
</style>
