<template>
  <div :class="['browser', { run: started }]" aria-label="Фрагмент настоящего отчёта по aicroauditor.com">
    <div class="chrome" aria-hidden="true">
      <span class="dots"><i></i><i></i><i></i></span>
      <span class="addr"><Lock :size="11" /> {{ report.domain }}</span>
    </div>
    <div class="body">
      <div class="thumb" aria-hidden="true">
        <img src="/landing/old-home-thumb.jpg" width="490" height="306" alt="" decoding="async" />
        <span class="scan-track"><span class="scan"></span></span>
      </div>
      <div class="report">
        <div class="r-head">
          <span class="r-title">Отчёт · {{ report.date }}</span>
          <span class="r-ok"><CheckCircle2 :size="14" aria-hidden="true" /> готов</span>
        </div>
        <div class="r-scores">
          <ScoreRing :value="ring.value.value" :final="report.score" :size="104" :progress="ringProgress" />
          <ul class="subscores">
            <li v-for="(s, i) in report.subscores" :key="s.label" :style="{ '--i': i }">
              <span class="ss-label">{{ s.label }}</span>
              <span class="ss-bar" aria-hidden="true"><span :style="{ '--w': s.value + '%' }"></span></span>
              <span class="ss-value">{{ s.value }}</span>
            </li>
          </ul>
        </div>
        <ul class="r-issues">
          <li v-for="(i, idx) in report.issues.slice(0, 3)" :key="idx" :class="'edge-' + i.priority" :style="{ '--i': idx }">
            <span :class="['prio', i.priority]">{{ priorityLabel[i.priority] }}</span>
            <span class="r-issue">{{ i.title }}</span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { Lock, CheckCircle2 } from 'lucide-vue-next'
import ScoreRing from './ScoreRing.vue'
import { sampleReport as report, priorityLabel } from './sample.js'
import { useCountUp, reducedMotion, prerendering } from './motion'

const started = ref(false)
const ring = useCountUp(report.score, 1300, { fromZero: true })
// Кольцо рисуется вместе со счётчиком
const ringProgress = computed(() => ring.value.value)

onMounted(() => {
  if (prerendering()) return
  if (reducedMotion()) { started.value = true; ring.start(); return }
  // Запуск после первой отрисовки: скан → кольцо и полоски → проблемы по очереди
  requestAnimationFrame(() => {
    started.value = true
    ring.start(700)
  })
})
</script>

<style scoped>
.browser {
  background: #fff; border-radius: 12px; overflow: hidden; color: #0f172a;
  border: 1px solid rgba(148, 163, 184, 0.35);
  box-shadow: 0 16px 32px rgba(2, 6, 23, 0.45), 0 0 0 1px rgba(99, 102, 241, 0.15);
}
/* Анимируемые части в своих слоях: при анимации не перерисовывается вся карточка с тенью */
.r-scores :deep(.ring), .ss-bar span, .r-issues li, .r-ok { will-change: transform, opacity; }
.chrome { display: flex; align-items: center; gap: 12px; height: 34px; padding: 0 12px; background: #f1f5f9; border-bottom: 1px solid #e2e8f0; }
.dots { display: inline-flex; gap: 6px; }
.dots i { width: 9px; height: 9px; border-radius: 50%; background: #cbd5e1; }
.addr { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 22px; max-width: 260px; margin: 0 auto; border-radius: 6px; background: #fff; border: 1px solid #e2e8f0; font-size: 12px; color: #475569; }
.body { display: grid; grid-template-columns: 124px minmax(0, 1fr); }

/* Миниатюра сайта и линия скана */
.thumb { position: relative; overflow: hidden; border-right: 1px solid #e2e8f0; background: #f8fafc; }
.thumb img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: left top; }
/* Линия скана едет через transform (без пересчёта раскладки): дорожка размером с миниатюру сдвигается вниз */
.scan-track { position: absolute; inset: 0; transform: translateY(-4px); will-change: transform; pointer-events: none; }
.scan { position: absolute; left: 0; right: 0; top: 0; height: 2px; background: #6366f1; box-shadow: 0 0 12px 3px rgba(99, 102, 241, 0.7); opacity: 0; }
.scan::after { content: ''; position: absolute; left: 0; right: 0; bottom: 2px; height: 60px; background: linear-gradient(to top, rgba(99, 102, 241, 0.18), transparent); }
.run .scan-track { animation: scan-move 1.6s cubic-bezier(.45, 0, .25, 1) 0.15s 1 forwards; }
.run .scan { animation: scan-fade 1.6s linear 0.15s 1 forwards; }
@keyframes scan-move { from { transform: translateY(-4px); } to { transform: translateY(100%); } }
@keyframes scan-fade { 0% { opacity: 1; } 85% { opacity: 1; } 100% { opacity: 0; } }

.report { padding: 16px 18px 18px; }
.r-head { display: flex; justify-content: space-between; align-items: center; font-size: 13px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0; }
.r-title { color: #475569; }
.r-ok { display: inline-flex; align-items: center; gap: 4px; color: #047857; font-weight: 600; opacity: 0; transition: opacity .4s 2.2s; }
.run .r-ok { opacity: 1; }
.r-scores { display: flex; gap: 18px; align-items: center; padding: 14px 0; border-bottom: 1px solid #e2e8f0; }
.subscores { list-style: none; margin: 0; padding: 0; flex: 1; display: grid; gap: 8px; }
.subscores li { display: grid; grid-template-columns: 84px minmax(0, 1fr) 24px; gap: 8px; align-items: center; font-size: 13px; }
.ss-label { color: #334155; }
.ss-bar { height: 6px; background: #e2e8f0; border-radius: 3px; overflow: hidden; }
.ss-bar span { display: block; height: 100%; width: var(--w); background: linear-gradient(90deg, #4f46e5, #7c3aed); border-radius: 3px; transform-origin: left; transform: scaleX(0); transition: transform 1s cubic-bezier(.2, .7, .2, 1); transition-delay: calc(0.8s + var(--i) * 0.12s); }
.run .ss-bar span { transform: scaleX(1); }
.ss-value { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
.r-issues { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 7px; }
.r-issues li { display: grid; gap: 1px; padding: 7px 10px; background: #f7f8fa; border-radius: 0 6px 6px 0; opacity: 0; transform: translateY(8px); transition: opacity .45s, transform .45s; transition-delay: calc(1.7s + var(--i) * 0.28s); }
.run .r-issues li { opacity: 1; transform: none; }
.r-issue { font-size: 13px; line-height: 1.35; }

@media (max-width: 720px) {
  /* На телефоне без миниатюры: она становилась элементом LCP и задерживала первый экран */
  .body { grid-template-columns: 1fr; }
  .thumb { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .ss-bar span { transform: none; }
  .r-issues li, .r-ok { opacity: 1; transform: none; }
}
</style>
