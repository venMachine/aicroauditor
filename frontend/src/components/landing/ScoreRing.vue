<template>
  <div class="ring" :style="{ width: size + 'px', height: size + 'px' }" role="img" :aria-label="`Оценка ${final ?? value} из 100`">
    <svg :viewBox="`0 0 ${size} ${size}`" :width="size" :height="size" aria-hidden="true">
      <defs>
        <linearGradient :id="gid" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#4f46e5" />
          <stop offset="1" stop-color="#7c3aed" />
        </linearGradient>
      </defs>
      <circle :cx="c" :cy="c" :r="r" fill="none" stroke="#e2e8f0" :stroke-width="stroke" />
      <circle
        :cx="c" :cy="c" :r="r" fill="none" :stroke="`url(#${gid})`" :stroke-width="stroke" stroke-linecap="round"
        :stroke-dasharray="len" :stroke-dashoffset="len * (1 - arc / 100)" :transform="`rotate(-90 ${c} ${c})`"
      />
    </svg>
    <div class="ring-label" aria-hidden="true">
      <span class="ring-value">{{ value }}</span>
      <span class="ring-max">из 100</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  value: { type: Number, required: true },
  // Доля дуги (0–100); по умолчанию равна value
  progress: { type: Number, default: null },
  // Итоговое значение для подписи экранного диктора (пока идёт счётчик)
  final: { type: Number, default: null },
  size: { type: Number, default: 120 },
  stroke: { type: Number, default: 8 }
})
// Детерминированный id: одинаковый в пререндере и при гидратации
const gid = `ring-grad-${props.size}-${props.stroke}`
const c = computed(() => props.size / 2)
const r = computed(() => props.size / 2 - props.stroke)
const len = computed(() => 2 * Math.PI * r.value)
const arc = computed(() => (props.progress ?? props.value))
</script>

<style scoped>
.ring { position: relative; flex: none; }
.ring svg { display: block; }
.ring-label { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.ring-value { font-family: 'Onest', 'Inter', sans-serif; font-weight: 700; font-size: 32px; line-height: 1; color: #0f172a; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.ring-max { font-size: 12px; color: #556274; margin-top: 4px; }
</style>
