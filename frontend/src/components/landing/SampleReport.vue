<template>
  <div ref="root" :class="['sample', { live }]">
    <!-- Скриншот прошлой версии главной с метками проблем -->
    <figure class="shot">
      <div class="shot-frame">
        <img src="/landing/old-home.jpg" width="720" height="768" alt="Прошлая версия главной aicroauditor.com" loading="lazy" decoding="async" />
        <button
          v-for="(i, idx) in issues"
          :key="idx"
          type="button"
          :class="['marker', i.priority, { active: active === idx }]"
          :style="{ left: i.marker.x + '%', top: i.marker.y + '%' }"
          :aria-label="`Проблема ${idx + 1}: ${i.title}`"
          :aria-controls="`issue-panel-${idx}`"
          :aria-expanded="active === idx"
          @click="select(idx, true)"
        >{{ idx + 1 }}</button>
      </div>
      <figcaption class="muted">Прошлая версия главной. Нажмите на метку: справа откроется проблема.</figcaption>
    </figure>

    <!-- Проблемы: аккордеон, связан с метками -->
    <div class="list">
      <div v-for="(i, idx) in issues" :key="idx" :ref="el => (items[idx] = el)" :class="['item', 'edge-' + i.priority, { open: active === idx }]">
        <h3 class="item-h">
          <button
            type="button"
            class="item-btn"
            :id="`issue-btn-${idx}`"
            :aria-expanded="active === idx"
            :aria-controls="`issue-panel-${idx}`"
            @click="select(active === idx ? -1 : idx)"
          >
            <span class="num" aria-hidden="true">{{ idx + 1 }}</span>
            <span class="item-main">
              <span :class="['prio', i.priority]">{{ priorityLabel[i.priority] }}</span>
              <span class="item-title">{{ i.title }}</span>
            </span>
            <ChevronDown class="chev" :size="18" aria-hidden="true" />
          </button>
        </h3>
        <div class="panel" :id="`issue-panel-${idx}`" role="region" :aria-labelledby="`issue-btn-${idx}`">
          <div class="panel-inner">
            <p class="where"><MapPin :size="14" aria-hidden="true" /> {{ i.marker.target }}</p>
            <div class="cols">
              <div>
                <h4>Почему это важно</h4>
                <p>{{ i.why }}</p>
              </div>
              <div>
                <h4>Что сделать</h4>
                <p>{{ i.todo }}</p>
              </div>
            </div>
            <h4>На чём основано</h4>
            <ul class="evidence">
              <li v-for="e in i.evidence" :key="e">{{ e }}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { ChevronDown, MapPin } from 'lucide-vue-next'
import { sampleReport, priorityLabel } from './sample.js'
import { reducedMotion } from './motion'

const issues = sampleReport.issues
const root = ref(null)
// Метки пульсируют, только пока блок на экране: бесконечная анимация вне экрана зря грузит слабые телефоны
const live = ref(false)
let io = null
onMounted(() => {
  if (reducedMotion() || typeof IntersectionObserver === 'undefined') return
  io = new IntersectionObserver(([e]) => { live.value = e.isIntersecting }, { threshold: 0.2 })
  io.observe(root.value)
})
onBeforeUnmount(() => io?.disconnect())
const active = ref(0)
const items = []

// Клик по метке открывает проблему в списке (и прокручивает к ней на узком экране)
const select = async (idx, fromMarker = false) => {
  active.value = idx
  if (!fromMarker || idx < 0) return
  await nextTick()
  const el = items[idx]
  if (el && window.innerWidth < 980) el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'nearest' })
}
</script>

<style scoped>
.sample { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 32px; align-items: start; }

.shot { margin: 0; position: sticky; top: 88px; }
.shot-frame { position: relative; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; background: #fff; }
.shot-frame img { display: block; width: 100%; height: auto; }
.shot figcaption { font-size: 13px; margin-top: 10px; }

.marker {
  position: absolute; transform: translate(-50%, -50%);
  width: 30px; height: 30px; border-radius: 50%; border: 2px solid #fff;
  color: #fff; font: 700 13px/1 'Inter', sans-serif; cursor: pointer;
  display: grid; place-items: center; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.35);
  transition: transform .2s;
}
.marker.urgent { background: #dc2626; }
.marker.important { background: #b45309; }
.marker.advice { background: #047857; }
.marker::after {
  content: ''; position: absolute; inset: -2px; border-radius: 50%; border: 2px solid currentColor;
  opacity: 0; pointer-events: none;
}
.live .marker::after { animation: pulse 2s ease-out infinite; }
.marker.urgent::after { color: #ef4444; }
.marker.important::after { color: #f59e0b; }
.marker.advice::after { color: #10b981; }
.marker.active { transform: translate(-50%, -50%) scale(1.18); box-shadow: 0 0 0 4px rgba(79, 70, 229, 0.35), 0 2px 8px rgba(15, 23, 42, 0.35); }
.marker:hover { transform: translate(-50%, -50%) scale(1.1); }
@keyframes pulse { 0% { transform: scale(1); opacity: .9; } 100% { transform: scale(2.1); opacity: 0; } }

.list { display: grid; gap: 10px; }
.item { background: #fff; border: 1px solid #e2e8f0; border-radius: 0 10px 10px 0; transition: border-color .2s, box-shadow .2s; }
.item.open { box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06); }
.item-h { margin: 0; font-size: inherit; }
.item-btn { width: 100%; display: grid; grid-template-columns: 26px minmax(0, 1fr) 20px; gap: 12px; align-items: center; padding: 14px 16px; background: none; border: 0; text-align: left; cursor: pointer; color: inherit; font: inherit; }
.num { width: 24px; height: 24px; border-radius: 50%; background: #f1f5f9; color: #334155; font-size: 12px; font-weight: 700; display: grid; place-items: center; }
.open .num { background: #4f46e5; color: #fff; }
.item-main { display: grid; gap: 2px; }
.item-title { font-weight: 600; line-height: 1.4; }
.chev { color: #556274; transition: transform .3s; }
.open .chev { transform: rotate(180deg); }

/* Плавное раскрытие: анимация высоты через grid-template-rows */
.panel { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .35s ease; }
.open .panel { grid-template-rows: 1fr; }
.panel-inner { overflow: hidden; padding: 0 16px; }
.open .panel-inner { padding-bottom: 18px; }
.where { display: flex; gap: 6px; align-items: center; font-size: 14px; color: #4338ca; padding-top: 12px; border-top: 1px solid #e2e8f0; margin-bottom: 12px; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
h4 { font: 600 13px/1.3 'Inter', sans-serif; color: #556274; margin: 0 0 4px; }
.panel p, .evidence { font-size: 15px; color: #334155; margin: 0 0 12px; }
.evidence { padding-left: 18px; margin-bottom: 0; }

@media (max-width: 980px) {
  .sample { grid-template-columns: 1fr; }
  .shot { position: static; }
}
@media (max-width: 560px) {
  .cols { grid-template-columns: 1fr; gap: 0; }
  .marker { width: 24px; height: 24px; font-size: 11px; }
}
</style>
