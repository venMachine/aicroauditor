// Факты о странице для промпта. Функция выполняется в браузере (page.evaluate), поэтому самодостаточна:
// никаких замыканий и внешних переменных. Числа — настоящие (все картинки и ссылки, а не первые N).
/* eslint-disable no-undef */
function extractFacts() {
  const clean = s => String(s || '').replace(/\s+/g, ' ').trim()
  const textOf = el => clean(el.innerText || el.textContent || el.value || el.getAttribute('aria-label') || '')
  const meta = sel => document.querySelector(sel)?.getAttribute('content') || null
  const vh = window.innerHeight
  const visible = el => {
    const r = el.getBoundingClientRect()
    const st = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none' && Number(st.opacity) > 0.05
  }
  const inFirstScreen = el => { const r = el.getBoundingClientRect(); return r.top < vh && r.bottom > 0 }
  const host = location.hostname.replace(/^www\./, '')
  // Cookie-баннер: по id/class или по короткому блоку с текстом про cookie. Его кнопки и текст — не оффер.
  const COOKIE_RE = /cookie|куки/i
  const attrs = e => `${e.id || ''} ${e.getAttribute && (e.getAttribute('class') || '')}`
  const inConsent = el => {
    for (let e = el, i = 0; e && e !== document.body && i < 8; e = e.parentElement, i++) {
      if (/cookie|consent/i.test(attrs(e))) return true
      const t = e.innerText || ''
      if (t.length < 800 && COOKIE_RE.test(t) && ['fixed', 'sticky'].includes(getComputedStyle(e).position)) return true
    }
    return false
  }

  // ===== Контраст кнопок (WCAG): цвет текста к первому непрозрачному фону вверх по дереву =====
  const parseColor = c => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 } }
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b) }
  const bgOf = el => { for (let e = el; e; e = e.parentElement) { const c = parseColor(getComputedStyle(e).backgroundColor); if (c && c.a > 0.5) return c; if (getComputedStyle(e).backgroundImage !== 'none') return null } return { r: 255, g: 255, b: 255, a: 1 } }
  const contrast = el => { const fg = parseColor(getComputedStyle(el).color); const bg = bgOf(el); if (!fg || !bg) return null; const a = lum(fg); const b = lum(bg); return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 10) / 10 }

  // ===== Кнопки и CTA =====
  const BTN = 'button, [role="button"], input[type="submit"], input[type="button"], a[class*="btn"], a[class*="button"], a[class*="Button"], a[class*="cta"]'
  const btnEls = Array.from(document.querySelectorAll(BTN)).filter(el => visible(el) && !inConsent(el))
  const buttons = []
  const seen = new Set()
  for (const el of btnEls) {
    const t = textOf(el).slice(0, 60)
    if (!t || seen.has(t)) continue
    seen.add(t)
    buttons.push({ text: t, contrast: contrast(el), firstScreen: inFirstScreen(el) })
    if (buttons.length >= 15) break
  }
  // Главная кнопка первого экрана: самая крупная вне шапки и меню (не «Войти» из навигации)
  const area = el => { const r = el.getBoundingClientRect(); return r.width * r.height }
  const firstBtns = btnEls.filter(el => inFirstScreen(el) && textOf(el))
  const firstCta = firstBtns.filter(el => !el.closest('header, nav, [role="navigation"]')).sort((x, y) => area(y) - area(x))[0] || firstBtns[0]

  // ===== Текст первого экрана =====
  const firstText = []
  const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT)
  let len = 0
  while (walker.nextNode() && len < 700) {
    const n = walker.currentNode
    const t = clean(n.nodeValue)
    if (!t || !n.parentElement || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(n.parentElement.tagName)) continue
    if (!visible(n.parentElement) || !inFirstScreen(n.parentElement) || inConsent(n.parentElement)) continue
    firstText.push(t)
    len += t.length + 1
  }

  // ===== Формы =====
  const FIELD = 'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="image"]):not([type="reset"]), select, textarea'
  const forms = Array.from(document.querySelectorAll('form')).filter(visible).slice(0, 5).map(f => {
    const fields = Array.from(f.querySelectorAll(FIELD))
    return { fields: fields.length, required: fields.filter(x => x.required || x.getAttribute('aria-required') === 'true').length }
  })

  // ===== Текст страницы: цены, контакты, доверие =====
  // Блоки с content-visibility: auto вне экрана браузер не отрисовывает, и innerText их пропускает
  // (так терялись цены и FAQ ниже первого экрана). Страницу не трогаем: принудительная отрисовка
  // меняет запомненную высоту блоков и скриншоты. Текст пропущенных блоков берём из textContent.
  const skippedText = []
  for (const el of document.querySelectorAll('body *')) {
    if (getComputedStyle(el).contentVisibility !== 'auto') continue
    if (skippedText.some(s => s.el.contains(el))) continue
    if (clean(el.innerText)) continue // блок отрисован, его текст уже есть в innerText
    const copy = el.cloneNode(true)
    copy.querySelectorAll('script, style, noscript, template').forEach(n => n.remove())
    skippedText.push({ el, text: copy.textContent })
  }
  const body = clean((document.body?.innerText || '') + ' ' + skippedText.map(s => s.text).join(' '))
  const priceRe = /(?:от\s*)?\d{1,3}(?:[   ]?\d{3})*(?:[.,]\d{1,2})?\s?(?:₽|руб\.?|р\.)/gi
  const priceExamples = Array.from(new Set(body.match(priceRe) || [])).slice(0, 5)
  const hrefs = Array.from(document.querySelectorAll('a[href]')).map(a => a.getAttribute('href') || '')
  const has = re => re.test(body)
  const contacts = {
    phone: hrefs.some(h => h.startsWith('tel:')) || /(\+7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}/.test(body),
    messengers: Array.from(new Set(hrefs.map(h => (h.match(/(t\.me|telegram\.me|wa\.me|whatsapp|viber|vk\.me|max\.ru)/i) || [])[1]).filter(Boolean).map(s => s.toLowerCase()))),
    email: hrefs.some(h => h.startsWith('mailto:')),
    address: !!document.querySelector('[itemprop="address"], address') || /\b(г\.|ул\.|улица|проспект|пр-т)\s/i.test(body)
  }
  const trust = {
    reviews: has(/отзыв|review|testimonial/i),
    cases: has(/кейс|case stud|портфолио|portfolio/i),
    clientLogos: Array.from(document.querySelectorAll('img')).filter(i => /logo|клиент|partner|client/i.test(`${i.alt} ${i.src} ${i.className}`)).length,
    guarantee: has(/гаранти|guarantee|возврат денег|money back/i)
  }

  // ===== Картинки и ссылки (точные числа) =====
  const imgs = Array.from(document.querySelectorAll('img'))
  let internal = 0
  let external = 0
  for (const a of document.querySelectorAll('a[href]')) {
    const h = a.getAttribute('href') || ''
    if (/^(#|javascript:|mailto:|tel:)/i.test(h)) continue
    try {
      const u = new URL(h, location.href)
      if (u.hostname.replace(/^www\./, '') === host) internal++
      else external++
    } catch { /* битая ссылка */ }
  }

  // ===== Разметка и SEO =====
  const schemaTypes = new Set()
  for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const walk = v => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { if (v['@type']) [].concat(v['@type']).forEach(t => schemaTypes.add(String(t))); if (v['@graph']) walk(v['@graph']) } }
      walk(JSON.parse(s.textContent))
    } catch { /* невалидный JSON-LD */ }
  }
  for (const el of document.querySelectorAll('[itemtype]')) schemaTypes.add(String(el.getAttribute('itemtype')).split('/').pop())

  const heads = tag => Array.from(document.querySelectorAll(tag)).map(textOf).filter(Boolean)
  const privacyLink = Array.from(document.querySelectorAll('a[href]')).some(a => /privacy|политик|конфиденциальн|персональн/i.test(`${a.getAttribute('href')} ${textOf(a)}`))
  const cookieBanner = Array.from(document.querySelectorAll('[id*="cookie" i], [class*="cookie" i], [id*="consent" i], [class*="consent" i]')).some(visible) ||
    Array.from(document.querySelectorAll('body *')).some(e => { const st = getComputedStyle(e); return ['fixed', 'sticky'].includes(st.position) && visible(e) && (e.innerText || '').length < 800 && COOKIE_RE.test(e.innerText || '') })

  return {
    lang: document.documentElement.getAttribute('lang') || null,
    title: clean(document.title) || null,
    description: meta('meta[name="description"]'),
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || null,
    viewport: meta('meta[name="viewport"]'),
    robots: meta('meta[name="robots"]'),
    ogTags: { title: !!meta('meta[property="og:title"]'), description: !!meta('meta[property="og:description"]'), image: !!meta('meta[property="og:image"]') },
    schemaTypes: Array.from(schemaTypes).slice(0, 10),
    h1: heads('h1').slice(0, 5),
    h2: heads('h2').slice(0, 10),
    h3: heads('h3').slice(0, 10),
    firstScreen: { text: firstText.join(' ').slice(0, 600), hasCta: !!firstCta, ctaText: firstCta ? textOf(firstCta).slice(0, 60) : null },
    buttons,
    forms: { count: forms.length, items: forms },
    // Только видимые абзацы, без повторов (скрытые окна входа и попапы не считаются)
    paragraphs: Array.from(new Set(Array.from(document.querySelectorAll('p')).filter(visible).map(textOf).filter(t => t.length >= 40))).slice(0, 10).map(t => t.slice(0, 300)),
    prices: { found: priceExamples.length > 0, rubleSign: body.includes('₽'), examples: priceExamples },
    contacts,
    trust,
    images: { total: imgs.length, withoutAlt: imgs.filter(i => !i.hasAttribute('alt')).length, emptyAlt: imgs.filter(i => i.getAttribute('alt') === '').length },
    links: { internal, external },
    security: { https: location.protocol === 'https:', cookieBanner, privacyLink }
  }
}

module.exports = { extractFacts }
