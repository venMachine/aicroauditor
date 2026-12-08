<template>
  <!-- Вход и регистрация: одна карточка, режим задаёт mode -->
  <div class="wrap auth">
    <section class="panel auth-card" :aria-labelledby="`auth-title-${mode}`">
      <h1 :id="`auth-title-${mode}`" class="auth-title">{{ t(`auth.${mode}.title`) }}</h1>
      <p class="auth-sub">{{ t(`auth.${mode}.subtitle`) }}</p>

      <p v-if="infoMsg" class="note note-info">{{ infoMsg }}</p>
      <p v-if="errorMsg" class="note note-error" role="alert">{{ errorMsg }}</p>

      <button type="button" class="btn btn-line btn-block google" @click="googleLogin">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        {{ t(`auth.${mode}.google`) }}
      </button>

      <div class="divider"><span>{{ t(`auth.${mode}.or`) }}</span></div>

      <form class="auth-form" @submit.prevent="submit">
        <div class="field">
          <label :for="`${mode}-email`">{{ t(`auth.${mode}.email`) }}</label>
          <input :id="`${mode}-email`" v-model="email" class="input" type="email" required autocomplete="email" />
        </div>
        <div class="field">
          <label :for="`${mode}-password`">{{ t(`auth.${mode}.password`) }}</label>
          <input
            :id="`${mode}-password`" v-model="password" class="input" type="password" required
            :minlength="isRegister ? 8 : null" :maxlength="isRegister ? 128 : null"
            :autocomplete="isRegister ? 'new-password' : 'current-password'"
            :aria-describedby="isRegister ? 'register-hint' : null"
          />
          <p v-if="isRegister" id="register-hint" class="hint">{{ t('auth.register.password_hint') }}</p>
        </div>
        <label v-if="isRegister" class="consent">
          <input v-model="marketingConsent" class="consent-input" type="checkbox" :disabled="loading" />
          <span>{{ t('auth.register.consent') }}</span>
        </label>
        <button type="submit" class="btn btn-coral btn-block" :disabled="loading">
          {{ loading ? t(`auth.${mode}.loading`) : t(`auth.${mode}.btn`) }}
        </button>
      </form>

      <p class="switch">
        {{ t(`auth.${mode}.switch`) }}
        <router-link class="link" :to="{ path: isRegister ? '/login' : '/register', query: redirect ? { redirect } : {} }">{{ t(`auth.${mode}.switch_link`) }}</router-link>
      </p>
    </section>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import axios from 'axios'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { reachGoal } from '../../metrika'
import { useStore } from '../../store'
import { apiErrorMessage } from '../../api'
import { safeRedirect, rememberRedirect } from '../../authRedirect'

const props = defineProps({ mode: { type: String, required: true } }) // 'login' | 'register'
const isRegister = computed(() => props.mode === 'register')

const { t } = useI18n()
const store = useStore()
const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const marketingConsent = ref(false)
const loading = ref(false)
const errorMsg = ref(route.query.error === 'google_auth_failed' ? t('errors.google_auth_failed') : '')
const infoMsg = ref(!isRegister.value && route.query.expired ? t('errors.invalid_token') : '')
// Куда вернуть после входа: например, к оплате тарифа, выбранного на главной
const redirect = safeRedirect(route.query.redirect)

const submit = async () => {
  loading.value = true
  errorMsg.value = ''
  infoMsg.value = ''
  try {
    const payload = { email: email.value, password: password.value }
    if (isRegister.value) payload.marketingConsent = marketingConsent.value
    const res = await axios.post(`/api/auth/${props.mode}`, payload)
    store.setToken(res.data.token)
    store.user = res.data.user
    if (isRegister.value) reachGoal('register')
    router.push(redirect || '/dashboard')
  } catch (err) {
    errorMsg.value = apiErrorMessage(err, t)
  } finally {
    loading.value = false
  }
}

// Google возвращает на /auth/callback без query, поэтому адрес возврата запоминаем заранее
const googleLogin = () => {
  rememberRedirect(redirect)
  window.location.href = '/api/auth/google'
}
</script>

<style scoped>
.auth { display: flex; justify-content: center; }
.auth-card { width: 100%; max-width: 480px; display: grid; gap: 20px; }
.auth-title { font: 700 clamp(26px, 3vw, 34px)/1.15 var(--head); letter-spacing: -0.02em; }
.auth-sub { margin-top: -10px; color: var(--muted); }
.google { gap: 12px; }
.divider { display: flex; align-items: center; gap: 14px; color: var(--muted); font-size: 15px; }
.divider::before, .divider::after { content: ''; flex: 1; height: 1px; background: var(--line); }
.auth-form { display: grid; gap: 18px; }
.auth-form .btn { margin-top: 6px; }
.hint { font-size: 14px; color: var(--muted); }
.consent { display: flex; align-items: flex-start; gap: 12px; color: var(--ink-2); font-size: 14px; line-height: 1.5; cursor: pointer; }
.consent-input { appearance: none; position: relative; flex: 0 0 20px; width: 20px; height: 20px; margin: 0; border: 1.5px solid var(--line); border-radius: 6px; background: var(--white); cursor: pointer; }
.consent-input:hover { border-color: var(--ultra); }
.consent-input:checked { border-color: var(--ultra); background: var(--ultra); }
.consent-input:checked::after { content: ''; position: absolute; left: 4px; top: 4px; width: 9px; height: 5px; border-left: 2px solid var(--white); border-bottom: 2px solid var(--white); transform: rotate(-45deg); }
.consent-input:focus-visible { outline: 3px solid rgba(47, 47, 228, 0.25); outline-offset: 3px; }
.consent-input:disabled { opacity: .5; cursor: not-allowed; }
.consent:has(.consent-input:disabled) { cursor: not-allowed; }
.switch { text-align: center; color: var(--ink-2); font-size: 16px; }

@media (max-width: 560px) {
  .auth-card { padding: 24px 20px; border-radius: 24px; }
}
</style>
