<template>
  <div class="wrap pricing-page">
      <h1 class="page-title">{{ t('pricing.title') }}</h1>
      <p class="page-sub sub">{{ t('pricing.subtitle') }}</p>

      <p v-if="error" class="note note-error pay-error" role="alert">{{ error }}</p>

      <ul class="plans">
        <li v-for="p in plans" :key="p.key" class="panel plan" :class="{ featured: p.featured }">
          <h2>{{ t(`pricing.${p.key}.title`) }}<span v-if="p.featured" class="badge">{{ t('pricing.best') }}</span></h2>
          <p class="price">{{ t(`pricing.${p.key}.price`) }}</p>
          <p class="per">{{ t(`pricing.${p.key}.per`) }}</p>
          <p class="plan-text">{{ t(`pricing.${p.key}.description`) }}</p>
          <button type="button" :class="['btn', p.featured ? 'btn-coral' : 'btn-line']" :disabled="loading === p.key" @click="pay(p.key)">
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
const plans = [{ key: 'single' }, { key: 'monthly', featured: true }, { key: 'pack15' }]
const loading = ref('')
const error = ref('')

const store = useStore()
const route = useRoute()
const router = useRouter()
const GUEST_CLICK = 'pay_click_plan'

// Ошибка оплаты показывается на странице (раньше был alert, который блокировал вкладку).
// auto — запуск по ?plan= (с главной или после регистрации), а не нажатие на этой странице
const pay = async (plan, { auto = false } = {}) => {
  error.value = ''
  // Гость: сначала регистрация, потом обратно сюда и сразу к оплате выбранного тарифа
  if (!store.token) {
    reachGoal('pay_click')
    try { sessionStorage.setItem(GUEST_CLICK, plan) } catch { /* без защиты от повтора цели */ }
    // replace при автозапуске: иначе «Назад» с регистрации вернёт на ?plan= и снова уведёт на регистрацию
    const to = { path: '/register', query: { redirect: `/pricing?plan=${plan}` } }
    return auto ? router.replace(to) : router.push(to)
  }
  // pay_click один раз на намерение: после регистрации автозапуск не шлёт цель повторно
  let counted = false
  try { counted = auto && sessionStorage.getItem(GUEST_CLICK) === plan; sessionStorage.removeItem(GUEST_CLICK) } catch { /* нет sessionStorage */ }
  if (!counted) reachGoal('pay_click')
  loading.value = plan
  try {
    const res = await axios.post('/api/payment/create', { plan })
    window.location.href = res.data.paymentUrl
  } catch (err) {
    error.value = apiErrorMessage(err, t)
    loading.value = ''
  }
}

// «Купить» на главной ведёт сюда с ?plan=… — сразу к оплате. Параметр убираем до перехода,
// чтобы «Назад» со страницы ЮKassa не создал второй платёж.
onMounted(() => {
  const plan = route.query.plan
  if (typeof plan === 'string' && plans.some(p => p.key === plan)) {
    if (store.token) router.replace({ path: '/pricing' })
    pay(plan, { auto: true })
  }
})
</script>

<style scoped>
.sub { max-width: 46ch; margin-bottom: 36px; }
.pay-error { margin: 0 0 20px; }
.plans { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; align-items: stretch; }
.plan { display: flex; flex-direction: column; }
.plans .plan h2 { font: 500 19px/1.3 var(--head); letter-spacing: -0.01em; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
.price { font: 700 clamp(34px, 4vw, 50px)/1 var(--head); letter-spacing: -0.03em; margin-top: 18px; }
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
</style>
