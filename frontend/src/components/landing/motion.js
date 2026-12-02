// Лёгкие эффекты без библиотек: появление при прокрутке, счётчики. Всё отключается при prefers-reduced-motion.
import { ref, onMounted, onBeforeUnmount } from 'vue'

// Сборка пререндера (scripts/prerender.mjs): анимации не запускаем, сохраняем начальное состояние
export const prerendering = () => typeof window !== 'undefined' && window.__PRERENDER__ === true

export const reducedMotion = () =>
  typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches

// На узких экранах (телефоны) появление блоков при прокрутке выключено: на слабых устройствах это заметно тормозит
const narrow = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(max-width: 767px)').matches

let observer = null
const callbacks = new WeakMap()

function getObserver() {
  if (observer || typeof IntersectionObserver === 'undefined') return observer
  observer = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      observer.unobserve(e.target)
      e.target.classList.add('is-in')
      const cb = callbacks.get(e.target)
      if (cb) cb()
    }
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 })
  return observer
}

// v-reveal: блок плавно появляется при прокрутке; v-reveal="2" — порядковый номер для задержки
export const vReveal = {
  mounted(el, binding) {
    el.classList.add('reveal')
    if (binding.value != null) el.style.setProperty('--i', binding.value)
    const io = getObserver()
    if (!io || reducedMotion() || narrow() || prerendering()) { el.classList.add('is-in'); return }
    // После гидратации пререндера блок уже видим — прячем и показываем по прокрутке
    el.classList.remove('is-in')
    io.observe(el)
  },
  unmounted(el) { observer?.unobserve(el) }
}

// Вызывает fn один раз, когда элемент появился на экране (или сразу, если наблюдатель недоступен)
export function onVisible(elRef, fn) {
  onMounted(() => {
    const el = elRef.value
    if (!el) return
    const io = getObserver()
    if (!io) { fn(); return }
    callbacks.set(el, fn)
    io.observe(el)
  })
  onBeforeUnmount(() => { if (elRef.value) observer?.unobserve(elRef.value) })
}

// Анимированное число: start() ведёт значение от 0 до target; без анимации сразу target
// fromZero: до старта показывать 0 (для анимации при загрузке, чтобы пререндер и первый кадр совпадали)
export function useCountUp(target, duration = 1200, { fromZero = false } = {}) {
  // fromZero: первый рендер всегда с 0 — так совпадают серверная разметка и гидратация; итог ставит start()
  const value = ref(fromZero ? 0 : target)
  let raf = 0
  const start = (delay = 0) => {
    if (reducedMotion()) { value.value = target; return }
    value.value = 0
    const run = () => {
      const t0 = performance.now()
      let last = 0
      // Обновляем не чаще раза в 50 мс: глазу хватает, а перерисовок в 3 раза меньше
      const tick = now => {
        const p = Math.min(1, (now - t0) / duration)
        if (now - last >= 50 || p === 1) {
          last = now
          value.value = Math.round(target * (1 - Math.pow(1 - p, 3)))
        }
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    }
    delay ? setTimeout(run, delay) : run()
  }
  onBeforeUnmount(() => cancelAnimationFrame(raf))
  return { value, start }
}

export const formatNum = n => n.toLocaleString('ru-RU').replace(/ /g, ' ')
