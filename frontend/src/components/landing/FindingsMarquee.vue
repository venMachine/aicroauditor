<template>
  <!-- Бегущая строка с находками из настоящих отчётов. Двигается, только пока видна на экране -->
  <section ref="root" :class="['marquee', { live }]" aria-label="Примеры находок из настоящих отчётов">
    <div class="track" aria-hidden="true">
      <ul v-for="copy in 2" :key="copy">
        <li v-for="f in findings" :key="f"><span class="dot"></span>{{ f }}</li>
      </ul>
    </div>
    <ul class="sr-only">
      <li v-for="f in findings" :key="f">{{ f }}</li>
    </ul>
  </section>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

// Находки взяты из реальных аудитов (aicroauditor.com, mail.ru и другие)
const findings = [
  'Нет поля для ссылки на первом экране',
  'Вёрстка прыгает при загрузке: CLS 0,175',
  'Два одинаковых заголовка H1',
  'Кнопка без подписи',
  'LCP 5,8 с при норме 2,5 с',
  'На странице нет цен',
  'Нет политики конфиденциальности',
  'HSTS не настроен'
]

const root = ref(null)
const live = ref(false)
let io = null
onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || typeof IntersectionObserver === 'undefined') return
  io = new IntersectionObserver(([e]) => { live.value = e.isIntersecting })
  io.observe(root.value)
})
onBeforeUnmount(() => io?.disconnect())
</script>

<style scoped>
.marquee { background: var(--night); color: var(--on-dark); overflow: hidden; padding: 22px 0; border-top: 1px solid #1d2140; border-bottom: 1px solid #1d2140; }
.track { display: flex; width: max-content; }
.live .track { animation: run 48s linear infinite; will-change: transform; }
ul { list-style: none; margin: 0; padding: 0; display: flex; }
li { display: inline-flex; align-items: center; gap: 14px; padding: 0 28px; font: 500 18px/1.2 var(--head); letter-spacing: -0.01em; white-space: nowrap; }
.dot { width: 10px; height: 10px; border-radius: 50%; background: var(--coral); box-shadow: 0 0 12px rgba(255, 90, 60, 0.8); flex: none; }
@keyframes run { to { transform: translateX(-50%); } }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) {
  .track { width: auto; flex-wrap: wrap; }
  .track ul:last-child { display: none; }
  ul { flex-wrap: wrap; row-gap: 12px; }
}
</style>
