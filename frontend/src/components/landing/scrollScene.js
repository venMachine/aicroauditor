// Сцена первого экрана для десктопа: плавная прокрутка (Lenis), приближение лупы (GSAP ScrollTrigger)
// и лёгкий параллакс за курсором. Загружается динамически и только когда она нужна, поэтому
// на телефоне и при prefers-reduced-motion GSAP и Lenis не скачиваются вовсе.

// Положение линзы на исходной картинке (вариант 1, 1536×864): центр и радиус в долях ширины/высоты
const IMG = { w: 1536, h: 864, cx: 0.696, cy: 0.492, r: 0.156, posX: 0.7, posY: 0.5 }

export function sceneAllowed() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(min-width: 1024px) and (min-height: 700px) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// Где центр линзы на экране при object-fit: cover и object-position 70% 50%
function lensPoint(box) {
  const s = Math.max(box.width / IMG.w, box.height / IMG.h)
  const w = IMG.w * s
  const h = IMG.h * s
  const ox = (box.width - w) * IMG.posX
  const oy = (box.height - h) * IMG.posY
  return { x: ox + IMG.cx * w, y: oy + IMG.cy * h, r: IMG.r * w }
}

export async function setupScene({ stage, media, layer, glints, text, report, peek }) {
  const [{ gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([
    import('gsap'), import('gsap/ScrollTrigger'), import('lenis')
  ])
  gsap.registerPlugin(ScrollTrigger)

  const lenis = new Lenis({ lerp: 0.11, anchors: true })
  lenis.on('scroll', ScrollTrigger.update)
  const tick = t => lenis.raf(t * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)

  stage.classList.add('zoom')
  const point = () => lensPoint(media.getBoundingClientRect())
  const diag = () => Math.hypot(window.innerWidth, window.innerHeight)
  // Радиус стекла в середине сцены: не больше 1,55 радиуса линзы и не заходит под шапку
  const HEADER = 76
  const glassR = p => Math.max(120, Math.min(p.r * 1.55, p.y - HEADER - 12))
  // Компактный список вписан в круг: квадрат со стороной R·√2, минус ~8% радиуса на отступ от оправы
  const placePeek = (p = point()) => {
    if (!peek) return
    const w = Math.round(glassR(p) * 1.28)
    peek.style.left = `${p.x}px`
    peek.style.top = `${p.y}px`
    peek.style.setProperty('--peek-w', `${w}px`)
  }
  placePeek()
  // Центр круга и компактного списка считаются в один момент: иначе после загрузки шрифтов и картинок они расходятся.
  // Ставим список только на первом отрезке (лупа ещё не увеличена), дальше лупа масштабируется и точка смещается.
  const clip = (r, withPeek = false) => () => {
    const p = point()
    if (withPeek) placePeek(p)
    return `circle(${typeof r === 'function' ? r(p) : r}px at ${p.x}px ${p.y}px)`
  }

  // Прокрутка: лупа приближается, сквозь её стекло проступает блок «Что в отчёте», затем он заполняет экран.
  // Правило: текст никогда не режется краем круга и нет кадров с пустым экраном.
  // 1) Компактный список растёт вместе с кругом (масштаб = радиус / радиус стекла): его полудиагональ ~0,71 R < R.
  // 2) Круг раскрывается до углов экрана, компактный список всё это время виден в центре.
  // 3) Когда круг закрыл экран, компактный список сменяется полной сеткой (перекрёстно, без паузы).
  const inner = report.querySelector('.report-inner')
  const farCorner = () => {
    const p = point()
    return Math.max(...[[0, 0], [window.innerWidth, 0], [0, window.innerHeight], [window.innerWidth, window.innerHeight]].map(([x, y]) => Math.hypot(x - p.x, y - p.y))) + 2
  }
  if (peek) gsap.set(peek, { x: 0, y: 0, xPercent: -50, yPercent: -50, transformOrigin: '50% 50%' }) // центр блока — в точке линзы

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: stage, start: 'top top', end: '+=150%', scrub: 0.6, pin: true, invalidateOnRefresh: true }
  })
  tl.fromTo(media, { scale: 1, transformOrigin: () => { const p = point(); return `${p.x}px ${p.y}px` } }, { scale: 1.7, duration: 0.5 }, 0)
    .to(text, { opacity: 0, y: -50, duration: 0.25 }, 0)
    .fromTo(report, { clipPath: clip(0, true) }, { clipPath: clip(glassR, true), duration: 0.5 }, 0)
    .fromTo(peek, { scale: 0.001, opacity: 0 }, { scale: 1, duration: 0.5 }, 0)
    .to(peek, { opacity: 1, duration: 0.15 }, 0.05)
    .to(media, { scale: 2.8, opacity: 0, duration: 0.3 }, 0.5)
    .to(report, { clipPath: clip(farCorner), duration: 0.25 }, 0.5)
    .to(peek, { opacity: 0, scale: 1.08, duration: 0.08 }, 0.75)
    .fromTo(inner, { scale: 0.96, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.15 }, 0.77)

  // Параллакс за курсором: картинка, блики и текст сдвигаются с разной силой (только пока сцена в начале)
  let tx = 0; let ty = 0; let cx = 0; let cy = 0; let raf = 0
  const onMove = e => {
    tx = (e.clientX / window.innerWidth - 0.5) * 2
    ty = (e.clientY / window.innerHeight - 0.5) * 2
    if (!raf) raf = requestAnimationFrame(step)
  }
  const step = () => {
    cx += (tx - cx) * 0.08
    cy += (ty - cy) * 0.08
    layer.style.transform = `translate3d(${cx * -14}px, ${cy * -10}px, 0)`
    glints.style.transform = `translate3d(${cx * -30}px, ${cy * -22}px, 0)`
    raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.002 ? requestAnimationFrame(step) : 0
  }
  stage.addEventListener('pointermove', onMove)

  return () => {
    stage.removeEventListener('pointermove', onMove)
    cancelAnimationFrame(raf)
    tl.scrollTrigger?.kill()
    tl.kill()
    gsap.ticker.remove(tick)
    lenis.destroy()
    stage.classList.remove('zoom')
    for (const el of [media, layer, glints, text, report, peek]) el?.removeAttribute('style')
  }
}
