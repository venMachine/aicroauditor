<template>
  <div class="ai pricing-page">
    <div class="wrap">
      <h1>{{ t('pricing.title') }}</h1>
      <p class="sub">{{ t('pricing.subtitle') }}</p>

      <p v-if="error" class="pay-error" role="alert">{{ error }}</p>

      <ul class="plans">
        <li v-for="p in plans" :key="p.key" :class="{ featured: p.featured }">
          <h2>{{ t(`pricing.${p.key}.title`) }}<span v-if="p.featured" class="badge">{{ t('pricing.best') }}</span></h2>
          <p class="price">{{ t(`pricing.${p.key}.price`) }}</p>
          <p class="per">{{ t(`pricing.${p.key}.per`) }}</p>
          <p class="plan-text">{{ t(`pricing.${p.key}.description`) }}</p>
          <button type="button" :class="['btn', p.featured ? 'btn-coral' : 'btn-line']" :disabled="loading === p.key" @click="pay(p.key)">
            {{ loading === p.key ? t('pricing.redirecting') : t('pricing.pay') }}
          </button>
        </li>
      </ul>
      <p class="note">{{ t('pricing.receipt_note') }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import axios from 'axios'
import '../components/landing/ai.css'
import { apiErrorMessage } from '../api'

const { t } = useI18n()
// «monthly» — пакет 5 аудитов, выделен как выгодный
const plans = [{ key: 'single' }, { key: 'monthly', featured: true }, { key: 'pack15' }]
const loading = ref('')
const error = ref('')

// Ошибка оплаты показывается на странице (раньше был alert, который блокировал вкладку)
const pay = async (plan) => {
  error.value = ''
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
const route = useRoute()
const router = useRouter()
onMounted(() => {
  const plan = route.query.plan
  if (typeof plan === 'string' && plans.some(p => p.key === plan)) {
    router.replace({ path: '/pricing' })
    pay(plan)
  }
})
</script>

<style scoped>
.pricing-page { padding: clamp(48px, 7vw, 96px) 0; min-height: 70vh;
  /* фирменные шрифты с подменой (swap): страница рисуется JS, optional оставил бы запасной */
  --head: 'Unbounded Swap', 'Unbounded Fallback', system-ui, sans-serif;
  --text: 'Golos Text Swap', 'Golos Fallback', system-ui, sans-serif;
}
h1 { font-size: clamp(30px, 4vw, 48px); line-height: 1.05; font-weight: 700; letter-spacing: -0.03em; }
.sub { color: var(--ink-2); margin: 14px 0 36px; max-width: 46ch; }
.pay-error { margin: 0 0 20px; padding: 14px 18px; border-radius: 14px; background: #fff1ee; color: var(--coral-ink); }
.plans { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-radius: 28px; box-shadow: inset 0 0 0 1.5px var(--line); }
.plans li { padding: 36px 32px; display: flex; flex-direction: column; }
.plans li + li { border-left: 1.5px solid var(--line); }
.plans h2 { font-size: 19px; font-weight: 500; }
.price { font: 700 clamp(34px, 4vw, 50px)/1 var(--head); letter-spacing: -0.03em; margin-top: 18px; }
.per { color: var(--ultra); font-weight: 600; font-size: 15px; margin-top: 10px; }
.plan-text { color: var(--ink-2); font-size: 16px; margin: 16px 0 28px; }
.plans .btn { margin-top: auto; align-self: flex-start; }
.plans .btn:disabled { opacity: 0.6; cursor: wait; }
.plans li.featured { position: relative; z-index: 1; margin: -10px 0; padding-top: 46px; padding-bottom: 46px; border-radius: 28px; background: #f4f5ff; box-shadow: inset 0 0 0 2px var(--ultra), 0 24px 48px rgba(47, 47, 228, 0.12); }
.plans li.featured + li, .plans li + li.featured { border-left-color: transparent; }
.badge { display: inline-block; margin-left: 12px; padding: 3px 10px; border-radius: 999px; background: var(--ultra); color: var(--white); font: 600 13px/1.4 var(--text); vertical-align: middle; }
.note { color: var(--muted); font-size: 15px; margin-top: 18px; }
@media (max-width: 860px) {
  .plans { grid-template-columns: 1fr; }
  .plans li + li { border-left: 0; border-top: 1.5px solid var(--line); }
  .plans li.featured { margin: 0; }
  .plans li.featured + li, .plans li + li.featured { border-top-color: transparent; }
}
</style>
