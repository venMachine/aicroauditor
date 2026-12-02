<template>
  <form class="url-form" @submit.prevent="submit" novalidate>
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
        :aria-describedby="error ? inputId + '-err' : undefined"
      />
      <button type="submit" class="btn btn-primary">Проверить бесплатно</button>
    </div>
    <p v-if="error" :id="inputId + '-err'" class="err" role="alert">{{ error }}</p>
    <p class="note">Первый аудит бесплатно · без карты · отчёт в PDF</p>
  </form>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { readToken } from '../../api'

const props = defineProps({ inputId: { type: String, default: 'lp-url' } })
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
.url-form { width: 100%; max-width: 560px; }
.row { display: flex; gap: 8px; }
input {
  flex: 1; height: 48px; padding: 0 14px; border: 1px solid #cbd5e1; border-radius: 8px;
  font: 400 16px/1 'Inter', system-ui, sans-serif; color: #0f172a; background: #fff;
}
input::placeholder { color: #94a3b8; }
input[aria-invalid='true'] { border-color: #dc2626; }
.err { color: #b91c1c; font-size: 14px; margin-top: 8px; }
.note { color: #556274; font-size: 14px; margin-top: 12px; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (max-width: 520px) {
  .row { flex-direction: column; }
  input { flex: none; width: 100%; }
  .row :deep(.btn), .row button { width: 100%; }
}
</style>
