<template>
  <form ref="formEl" :class="['url-form', { 'on-dark': dark }]" @submit.prevent="submit" novalidate>
    <label :for="inputId" class="sr-only">Адрес сайта</label>
    <div class="row">
      <input
        :id="inputId"
        v-model="url"
        type="text"
        inputmode="url"
        autocomplete="url"
        :placeholder="placeholder"
        :aria-invalid="!!error"
        :aria-describedby="error ? inputId + '-err' : inputId + '-note'"
        @focus="focused = true"
        @blur="focused = false"
      />
      <button type="submit" class="btn btn-glow">Проверить бесплатно</button>
    </div>
    <p v-if="error" :id="inputId + '-err'" class="err" role="alert">{{ error }}</p>
    <p :id="inputId + '-note'" class="note">Первый аудит бесплатно · без карты · отчёт в PDF</p>
  </form>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { readToken } from '../../api'
import { reducedMotion } from './motion'

const props = defineProps({
  inputId: { type: String, default: 'lp-url' },
  dark: { type: Boolean, default: false },
  typing: { type: Boolean, default: false }
})
const router = useRouter()
const url = ref('')
const error = ref('')
const focused = ref(false)

// Примеры адресов печатаются в подсказке по буквам (только пока поле пустое и не в фокусе)
const EXAMPLES = ['вашсайт.ru', 'магазин-обуви.рф', 'clinic-example.ru', 'landing.example.com']
const placeholder = ref(EXAMPLES[0])
const formEl = ref(null)
let timer = 0
let visible = true
let io = null
onMounted(() => {
  if (!props.typing || reducedMotion()) return
  // Печатаем, только пока форма на экране и вкладка открыта
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
    io.observe(formEl.value)
  }
  let word = 0
  let pos = EXAMPLES[0].length
  let deleting = true
  const step = () => {
    if (focused.value || url.value || !visible || document.hidden) { timer = setTimeout(step, 800); return }
    if (deleting) {
      pos--
      if (pos <= 0) { deleting = false; word = (word + 1) % EXAMPLES.length }
    } else {
      pos++
      if (pos >= EXAMPLES[word].length) { deleting = true; placeholder.value = EXAMPLES[word]; timer = setTimeout(step, 1800); return }
    }
    placeholder.value = EXAMPLES[word].slice(0, Math.max(pos, 0)) || '​'
    timer = setTimeout(step, deleting ? 35 : 75)
  }
  timer = setTimeout(step, 4000)
})
onBeforeUnmount(() => { clearTimeout(timer); io?.disconnect() })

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
  flex: 1; height: 52px; padding: 0 16px; border: 1px solid #cbd5e1; border-radius: 8px;
  font: 400 16px/1 'Inter', system-ui, sans-serif; color: #0f172a; background: #fff;
}
input::placeholder { color: #64748b; }
input[aria-invalid='true'] { border-color: #dc2626; }
.row .btn { height: 52px; }
.err { color: #b91c1c; font-size: 14px; margin-top: 8px; }
.note { color: #556274; font-size: 14px; margin-top: 12px; }
.on-dark input { border-color: #334155; }
.on-dark .note { color: #a8b3c4; }
.on-dark .err { color: #fca5a5; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (max-width: 520px) {
  .row { flex-direction: column; }
  input { flex: none; width: 100%; }
  .row .btn { width: 100%; }
}
</style>
