<template>
  <form :class="['url-form', { 'on-dark': dark }]" @submit.prevent="submit" novalidate>
    <label :for="inputId" class="sr-only">Адрес сайта</label>
    <div class="row">
      <input
        :id="inputId"
        v-model="url"
        type="text"
        inputmode="url"
        autocomplete="url"
        placeholder="вашсайт.ru"
        :aria-invalid="!!error"
        :aria-describedby="error ? inputId + '-err' : inputId + '-note'"
      />
      <button type="submit" class="btn btn-coral">Проверить бесплатно</button>
    </div>
    <p v-if="error" :id="inputId + '-err'" class="err" role="alert">{{ error }}</p>
    <p :id="inputId + '-note'" class="note">Первый аудит бесплатно и без карты. Отчёт можно скачать в PDF.</p>
  </form>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { readToken } from '../../api'

defineProps({
  inputId: { type: String, default: 'lp-url' },
  dark: { type: Boolean, default: false }
})
const router = useRouter()
const url = ref('')
const error = ref('')

// Адрес передаём дальше: после регистрации (или сразу в кабинете) поле будет заполнено
const submit = () => {
  const value = url.value.trim()
  if (!value || !/\.[a-zа-я]{2,}/i.test(value)) {
    error.value = 'Введите адрес сайта, например: example.ru'
    return
  }
  error.value = ''
  router.push({ path: readToken() ? '/dashboard' : '/register', query: { url: value } })
}
</script>

<style scoped>
.url-form { width: 100%; max-width: 580px; }
.row { display: flex; gap: 8px; padding: 6px; border-radius: 999px; background: #fff; box-shadow: 0 0 0 1.5px var(--line); }
input {
  flex: 1; height: 54px; padding: 0 20px; border: 0; border-radius: 999px; background: transparent;
  font: 400 17px/1 var(--text); color: var(--ink);
}
input:focus-visible { outline: none; }
.row:focus-within { box-shadow: 0 0 0 3px #8f8ff7; }
input::placeholder { color: #6b7090; }
input[aria-invalid='true'] { color: var(--coral-ink); }
.err { color: var(--coral-ink); font-size: 15px; margin-top: 10px; padding-left: 20px; }
.note { color: var(--muted); font-size: 15px; margin-top: 12px; padding-left: 20px; }
.on-dark .row { background: rgba(255, 255, 255, 0.96); box-shadow: none; }
.on-dark .note { color: var(--on-dark-2); }
.on-dark .err { color: #ffb4a6; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (max-width: 560px) {
  .row { flex-direction: column; border-radius: 28px; padding: 8px; }
  input { flex: none; width: 100%; }
  .row .btn { width: 100%; }
  .err, .note { padding-left: 4px; }
}
</style>
