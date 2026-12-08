<template>
  <div class="wrap pricing-page">
      <h1 class="page-title">{{ t('pricing.title') }}</h1>
      <p class="page-sub sub">{{ t('pricing.subtitle') }}</p>

      <div class="promo">
        <form @submit.prevent="applyPromo()">
          <div class="field">
            <label for="promo-code">{{ t('pricing.promo.label') }}</label>
            <div class="promo-controls">
              <input
                id="promo-code" :value="promoInput" class="input" type="text" autocomplete="off" maxlength="32"
                :disabled="promoLoading" @input="onPromoInput"
              />
              <button type="submit" class="btn btn-line btn-sm" :disabled="promoLoading || !promoInput.trim()">
                {{ promoLoading ? t('pricing.promo.applying') : t('pricing.promo.apply') }}
              </button>
            </div>
          </div>
        </form>
        <p v-if="appliedCode" class="note note-info promo-applied">
          <span>{{ t('pricing.promo.applied', { code: appliedCode, percent: promoPercent }) }}</span>
          <button type="button" class="btn-quiet" @click="clearPromo">{{ t('pricing.promo.remove') }}</button>
        </p>
        <p v-if="promoError" class="note note-error" role="alert">{{ promoError }}</p>
      </div>

      <p v-if="error" class="note note-error pay-error" role="alert">{{ error }}</p>

      <ul class="plans">
        <li v-for="p in plans" :key="p.key" class="panel plan" :class="{ featured: p.featured }">
          <h2>{{ t(`pricing.${p.key}.title`) }}<span v-if="p.featured" class="badge">{{ t('pricing.best') }}</span></h2>
          <p class="price">
            <span>{{ priceText(p) }}</span>
            <s v-if="promoPrices[p.key]" class="old-price">{{ formatMoney(promoPrices[p.key].originalAmount) }} ₽</s>
          </p>
          <p class="per">{{ perText(p) }}</p>
          <p class="plan-text">{{ t(`pricing.${p.key}.description`) }}</p>
          <button type="button" :class="['btn', p.featured ? 'btn-coral' : 'btn-line']" :disabled="promoLoading || !!loading" @click="pay(p.key)">
            {{ loading === p.key ? t('pricing.redirecting') : t('pricing.pay') }}
          </button>
        </li>
      </ul>
      <p class="receipt">{{ t('pricing.receipt_note') }}</p>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import axios from 'axios'
import { apiErrorMessage } from '../api'
import { reachGoal } from '../metrika'
import { useStore } from '../store'

const { t } = useI18n()
// «monthly» — пакет 5 аудитов, выделен как выгодный
const plans = [{ key: 'single', credits: 1 }, { key: 'monthly', credits: 5, featured: true }, { key: 'pack15', credits: 15 }]
const loading = ref('')
const error = ref('')
const promoInput = ref('')
const appliedCode = ref('')
const promoPercent = ref(0)
const promoPrices = ref({})
const promoLoading = ref(false)
const promoError = ref('')

const store = useStore()
const route = useRoute()
const router = useRouter()
const GUEST_CLICK = 'pay_click_plan'
const PROMO_STORAGE = 'promo_code'

const normalizePromo = (value) => typeof value === 'string' ? value.trim().toUpperCase().slice(0, 32) : ''
const formatMoney = (value) => new Intl.NumberFormat('ru-RU').format(value)

const onPromoInput = (event) => {
  promoInput.value = event.target.value.toUpperCase()
}

const storePromo = (code) => {
  try {
    if (code) sessionStorage.setItem(PROMO_STORAGE, code)
    else sessionStorage.removeItem(PROMO_STORAGE)
  } catch { /* приватный режим — код останется только в адресе возврата */ }
}

const promoErrorMessage = (err) => {
  const code = err?.response?.data?.code
  if (code && (code.startsWith('promo_') || code === 'invalid_plan' || code === 'rate_limited')) {
    const key = `pricing.promo.errors.${code}`
    const message = t(key)
    if (message !== key) return message
  }
  return apiErrorMessage(err, t)
}

const priceText = (plan) => promoPrices.value[plan.key]
  ? `${formatMoney(promoPrices.value[plan.key].amount)} ₽`
  : t(`pricing.${plan.key}.price`)

const perText = (plan) => {
  const discount = promoPrices.value[plan.key]
  if (!discount) return t(`pricing.${plan.key}.per`)
  const price = `${formatMoney(Math.floor(discount.amount / plan.credits))} ₽`
  return t('pricing.promo.per_audit', { price })
}

const applyPromo = async (value = promoInput.value) => {
  const code = normalizePromo(value)
  promoInput.value = code
  if (!code || promoLoading.value) return false
  promoLoading.value = true
  promoError.value = ''
  error.value = ''
  try {
    // Цены меняем только после успешной проверки всех тарифов: частичной скидки не бывает.
    const results = await Promise.all(plans.map(plan =>
      axios.post('/api/payment/promo/check', { plan: plan.key, code })
    ))
    const prices = {}
    results.forEach((res, index) => { prices[plans[index].key] = res.data })
    appliedCode.value = results[0].data.code || code
    promoPercent.value = results[0].data.percent
    promoPrices.value = prices
    promoInput.value = appliedCode.value
    storePromo(appliedCode.value)
    return true
  } catch (err) {
    promoError.value = promoErrorMessage(err)
    return false
  } finally {
    promoLoading.value = false
  }
}

const clearPromo = () => {
  appliedCode.value = ''
  promoPercent.value = 0
  promoPrices.value = {}
  promoInput.value = ''
  promoError.value = ''
  storePromo('')
}

// Ошибка оплаты показывается на странице (раньше был alert, который блокировал вкладку).
// auto — запуск по ?plan= (с главной или после регистрации), а не нажатие на этой странице
const pay = async (plan, { auto = false } = {}) => {
  if (promoLoading.value) return
  error.value = ''
  promoError.value = ''
  // Гость: сначала регистрация, потом обратно сюда и сразу к оплате выбранного тарифа
  if (!store.token) {
    reachGoal('pay_click')
    try { sessionStorage.setItem(GUEST_CLICK, plan) } catch { /* без защиты от повтора цели */ }
    storePromo(appliedCode.value)
    const promo = appliedCode.value ? `&promo=${encodeURIComponent(appliedCode.value)}` : ''
    // replace при автозапуске: иначе «Назад» с регистрации вернёт на ?plan= и снова уведёт на регистрацию
    const to = { path: '/register', query: { redirect: `/pricing?plan=${plan}${promo}` } }
    return auto ? router.replace(to) : router.push(to)
  }
  // pay_click один раз на намерение: после регистрации автозапуск не шлёт цель повторно
  let counted = false
  try { counted = auto && sessionStorage.getItem(GUEST_CLICK) === plan; sessionStorage.removeItem(GUEST_CLICK) } catch { /* нет sessionStorage */ }
  if (!counted) reachGoal('pay_click')
  loading.value = plan
  try {
    const payload = appliedCode.value ? { plan, promo: appliedCode.value } : { plan }
    const res = await axios.post('/api/payment/create', payload)
    window.location.href = res.data.paymentUrl
  } catch (err) {
    const code = err?.response?.data?.code
    if (err?.response?.status === 400 && code?.startsWith('promo_')) {
      clearPromo()
      promoError.value = promoErrorMessage(err)
    } else {
      error.value = apiErrorMessage(err, t)
    }
    loading.value = ''
  }
}

// «Купить» на главной ведёт сюда с ?plan=… — сразу к оплате. Параметр убираем до перехода,
// чтобы «Назад» со страницы ЮKassa не создал второй платёж. Промокод проверяем до создания платежа.
onMounted(async () => {
  const plan = route.query.plan
  const validPlan = typeof plan === 'string' && plans.some(p => p.key === plan)
  if (validPlan && store.token) router.replace({ path: '/pricing' })

  let promo = normalizePromo(route.query.promo)
  if (!promo) {
    try { promo = normalizePromo(sessionStorage.getItem(PROMO_STORAGE)) } catch { /* нет sessionStorage */ }
  }
  if (promo && !await applyPromo(promo)) return
  if (validPlan) pay(plan, { auto: true })
})
</script>

<style scoped>
.sub { max-width: 46ch; margin-bottom: 24px; }
.promo { max-width: 560px; display: grid; gap: 12px; margin-bottom: 32px; }
.promo-controls { display: flex; gap: 12px; }
.promo-controls .input { min-width: 0; text-transform: uppercase; }
.promo-controls .btn { flex-shrink: 0; height: 54px; }
.promo-applied { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; }
.pay-error { margin: 0 0 20px; }
.plans { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; align-items: stretch; }
.plan { display: flex; flex-direction: column; }
.plans .plan h2 { font: 500 19px/1.3 var(--head); letter-spacing: -0.01em; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.price { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 14px; font: 700 clamp(34px, 4vw, 50px)/1 var(--head); letter-spacing: -0.03em; margin-top: 18px; }
.old-price { color: var(--muted); font: 500 20px/1.2 var(--text); letter-spacing: 0; }
.per { color: var(--ultra); font-weight: 600; font-size: 15px; margin-top: 10px; }
.plan-text { color: var(--ink-2); font-size: 16px; margin: 16px 0 28px; }
.plan .btn { margin-top: auto; align-self: flex-start; }
.plan .btn:disabled { cursor: wait; }
.plans .plan.featured { position: relative; box-shadow: inset 0 0 0 2px var(--ultra), 0 24px 48px rgba(47, 47, 228, 0.12); }
/* Метка на верхнем крае карточки: цена стоит на одной линии с соседними */
.badge { position: absolute; top: -14px; left: clamp(24px, 3.5vw, 40px); padding: 4px 12px; border-radius: 999px; background: var(--ultra); color: var(--white); font: 600 13px/1.4 var(--text); }
.receipt { color: var(--muted); font-size: 15px; margin-top: 20px; }
@media (max-width: 900px) {
  .plans { grid-template-columns: 1fr; gap: 16px; }
  .plan .btn { align-self: stretch; }
}
@media (max-width: 480px) {
  .promo-controls { align-items: stretch; }
  .promo-controls .btn { padding-inline: 14px; }
}
</style>
