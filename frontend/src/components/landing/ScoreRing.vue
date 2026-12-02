<template>
  <div class="ring" :style="{ width: size + 'px', height: size + 'px' }" role="img" :aria-label="`Оценка ${value} из 100`">
    <svg :viewBox="`0 0 ${size} ${size}`" :width="size" :height="size" aria-hidden="true">
      <circle :cx="c" :cy="c" :r="r" fill="none" stroke="#e2e8f0" :stroke-width="stroke" />
      <circle
        :cx="c" :cy="c" :r="r" fill="none" stroke="#4f46e5" :stroke-width="stroke" stroke-linecap="round"
        :stroke-dasharray="len" :stroke-dashoffset="len * (1 - value / 100)" :transform="`rotate(-90 ${c} ${c})`"
      />
    </svg>
    <div class="ring-label">
      <span class="ring-value">{{ value }}</span>
      <span class="ring-max">из 100</span>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  value: { type: Number, required: true },
  size: { type: Number, default: 120 },
  stroke: { type: Number, default: 8 }
})
const c = computed(() => props.size / 2)
const r = computed(() => props.size / 2 - props.stroke)
const len = computed(() => 2 * Math.PI * r.value)
</script>

<style scoped>
.ring { position: relative; flex: none; }
.ring svg { display: block; }
.ring-label { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.ring-value { font-family: 'Onest', 'Inter', sans-serif; font-weight: 700; font-size: 34px; line-height: 1; color: #0f172a; letter-spacing: -0.02em; }
.ring-max { font-size: 12px; color: #556274; margin-top: 4px; }
</style>
