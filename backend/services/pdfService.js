// PDF-отчёт в стиле сайта: тёмная обложка (ультрамарин, стекло), коралл для проблем, иконки из набора.
// Шрифты как на сайте: Unbounded (заголовки, цифры) и Golos Text (текст), статические TTF в assets/fonts (OFL).
// DejaVu Sans (пакет dejavu-fonts-ttf) — запасной: строка с символом, которого нет в шрифте (эмодзи, ✓), набирается им.
const path = require('path')
const fs = require('fs')
const PDFDocument = require('pdfkit')

const fontkit = require('fontkit')
const { formatMetric, metricName, METRIC_KEYS } = require('../utils/metricFormat')
const { headerRows } = require('../utils/securityHeaders')
const FONT_DIR = path.join(path.dirname(require.resolve('dejavu-fonts-ttf/package.json')), 'ttf')
const OWN_FONTS = path.join(__dirname, '..', 'assets', 'fonts')
const FONTS = {
  head: path.join(OWN_FONTS, 'Unbounded-Bold.ttf'),
  headMedium: path.join(OWN_FONTS, 'Unbounded-Medium.ttf'),
  regular: path.join(OWN_FONTS, 'GolosText-Regular.ttf'),
  bold: path.join(OWN_FONTS, 'GolosText-SemiBold.ttf')
}
const FALLBACK = {
  head: path.join(FONT_DIR, 'DejaVuSans-Bold.ttf'),
  headMedium: path.join(FONT_DIR, 'DejaVuSans-Bold.ttf'),
  regular: path.join(FONT_DIR, 'DejaVuSans.ttf'),
  bold: path.join(FONT_DIR, 'DejaVuSans-Bold.ttf')
}
const glyphs = {}
// Есть ли в шрифте все символы строки
function covers(name, text) {
  const f = glyphs[name] || (glyphs[name] = fontkit.openSync(FONTS[name]))
  for (const ch of text) {
    const cp = ch.codePointAt(0)
    if (cp > 32 && !f.hasGlyphForCodePoint(cp)) return false
  }
  return true
}

// Регистрирует шрифты и подменяет doc.text: строка с отсутствующим символом идёт запасным шрифтом
function setupFonts(doc) {
  for (const [name, file] of Object.entries(FONTS)) {
    doc.registerFont(name, file)
    doc.registerFont(`${name}-fb`, FALLBACK[name])
  }
  let current = 'regular'
  const font = doc.font.bind(doc)
  const text = doc.text.bind(doc)
  doc.font = (name, ...rest) => { if (FONTS[name]) current = name; return font(name, ...rest) }
  doc.text = (value, ...rest) => {
    if (typeof value === 'string' && FONTS[current] && !covers(current, value)) {
      font(`${current}-fb`)
      const res = text(value, ...rest)
      font(current)
      return res
    }
    return text(value, ...rest)
  }
}
const ASSETS = path.join(__dirname, '..', 'assets', 'pdf')
const asset = name => { const p = path.join(ASSETS, name); return fs.existsSync(p) ? p : null }

const C = {
  night: '#0B0D1A', ultra: '#2F2FE4', ultraLight: '#8F8FF7', coral: '#FF5A3C', coralSoft: '#FF9B85',
  ink: '#0B0D1A', ink2: '#3A3F5C', muted: '#5B6080', line: '#D9DCF0', onDark: '#F4F5FF', onDark2: '#B9BDE3', track: '#262A4A'
}
const PRIO = {
  urgent: { color: C.coral, ru: 'Срочно', en: 'Urgent' },
  important: { color: C.coralSoft, ru: 'Важно', en: 'Important' },
  advice: { color: C.ultraLight, ru: 'Совет', en: 'Advice' }
}

const L = {
  ru: {
    brand: 'AI CRO Auditor', title: 'Аудит сайта', date: 'Дата проверки', score: 'из 100',
    sub: { conversion: 'Конверсия', ux: 'UX', seo: 'SEO', speed: 'Скорость', security: 'Безопасность' },
    meaning: s => s >= 90 ? 'Сильная страница, остались мелочи.' : s >= 75 ? 'Хорошая база, есть что улучшить.' : s >= 50 ? 'Есть заметные проблемы, которые стоят заявок.' : 'Много серьёзных проблем: начните со срочных пунктов.',
    summary: 'Главное', issues: 'Главные проблемы', speed: 'Скорость', seo: 'SEO', ux: 'UX и конверсия', security: 'Безопасность', plan: 'План и прогноз',
    why: 'Почему это важно', impact: 'Влияние на бизнес', todo: 'Что сделать', resources: 'Кто и сколько времени', expected: 'Ожидаемый эффект (оценка ИИ)',
    evidence: 'На чём основано', manual: 'проверить вручную', range: 'Ожидаемое изменение',
    prioritization: 'Приоритеты', roadmap: 'Дорожная карта', forecast: 'Прогноз', traffic: 'Трафик', conversion: 'Конверсия', timeline: 'Сроки',
    noData: 'нет данных', secHeaders: 'Заголовки безопасности', has: 'есть', hasNot: 'нет', metricsNote: 'Замер PageSpeed Insights (Lighthouse) и данные Chrome UX Report.',
    footer: 'Отчёт подготовлен AI CRO Auditor · aicroauditor.com', page: 'стр.'
  },
  en: {
    brand: 'AI CRO Auditor', title: 'Website audit', date: 'Audit date', score: 'of 100',
    sub: { conversion: 'Conversion', ux: 'UX', seo: 'SEO', speed: 'Speed', security: 'Security' },
    meaning: s => s >= 90 ? 'A strong page, only small things left.' : s >= 75 ? 'A good base with room to improve.' : s >= 50 ? 'Noticeable problems that cost you leads.' : 'Many serious problems: start with the urgent items.',
    summary: 'Summary', issues: 'Key issues', speed: 'Speed', seo: 'SEO', ux: 'UX and conversion', security: 'Security', plan: 'Plan and forecast',
    why: 'Why it matters', impact: 'Business impact', todo: 'What to do', resources: 'Resources', expected: 'Expected effect (AI estimate)',
    evidence: 'Based on', manual: 'check manually', range: 'Expected change',
    prioritization: 'Priorities', roadmap: 'Roadmap', forecast: 'Forecast', traffic: 'Traffic', conversion: 'Conversion', timeline: 'Timeline',
    noData: 'no data', secHeaders: 'Security headers', has: 'yes', hasNot: 'no', metricsNote: 'PageSpeed Insights (Lighthouse) measurement and Chrome UX Report data.',
    footer: 'Report by AI CRO Auditor · aicroauditor.com', page: 'p.'
  }
}

const str = v => (v === null || v === undefined ? '' : typeof v === 'string' ? v : typeof v === 'object' ? Object.values(v).map(str).filter(Boolean).join('\n\n') : String(v))
const priorityKey = p => { const s = String(p || '').toLowerCase(); return /crit|urgent|срочн|критич/.test(s) ? 'urgent' : /high|important|важн|высок/.test(s) ? 'important' : 'advice' }
const { subscores } = require('../utils/subscores')
const num = v => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)

function drawCover(doc, audit, t, lang) {
  const W = doc.page.width
  const H = doc.page.height
  doc.rect(0, 0, W, H).fill(C.night)
  const glow = doc.radialGradient(W * 0.78, H * 0.28, 0, W * 0.78, H * 0.28, 300)
  glow.stop(0, C.ultra, 0.55).stop(1, C.night, 0)
  doc.rect(0, 0, W, H).fill(glow)

  const cover = asset('cover.jpg')
  if (cover) {
    doc.image(cover, 0, H - 340, { width: W })
    const fade = doc.linearGradient(0, H - 340, 0, H - 200)
    fade.stop(0, C.night, 1).stop(1, C.night, 0)
    doc.rect(0, H - 341, W, 142).fill(fade)
  }

  doc.font('headMedium').fontSize(10).fillColor(C.onDark2).text(t.brand, 50, 50)
  doc.font('regular').fontSize(13).fillColor(C.onDark2).text(t.title, 50, 120)
  doc.font('head').fontSize(24).fillColor(C.onDark).text(audit.url.replace(/^https?:\/\//, '').replace(/\/$/, ''), 50, 142, { width: 330 })
  const date = new Date(audit.createdAt).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Moscow' })
  doc.font('regular').fontSize(11).fillColor(C.onDark2).text(`${t.date}: ${date}`, 50, doc.y + 8)

  // Кольцо оценки
  const score = num(audit.score)
  const cx = 470; const cy = 190; const r = 54
  doc.lineWidth(9).strokeColor(C.track).circle(cx, cy, r).stroke()
  if (score !== null && score > 0) {
    const a0 = -Math.PI / 2
    const a1 = a0 + (Math.PI * 2 * Math.min(score, 99.9)) / 100
    doc.lineWidth(9).lineCap('round').strokeColor(C.ultraLight)
      .path(arcPath(cx, cy, r, a0, a1)).stroke()
  }
  doc.font('head').fontSize(28).fillColor(C.onDark).text(score === null ? '—' : String(score), cx - 50, cy - 20, { width: 100, align: 'center' })
  doc.font('regular').fontSize(9).fillColor(C.onDark2).text(t.score, cx - 50, cy + 14, { width: 100, align: 'center' })

  // Подоценки
  // Подоценки (4 или 5 — с «Конверсией») делят ширину поровну
  const subs = subscores(audit)
  const step = (W - 100) / subs.length
  const bar = step - 20
  let x = 50
  const y = 300
  for (const { key, value } of subs) {
    doc.font('regular').fontSize(9).fillColor(C.onDark2).text(t.sub[key], x, y, { width: step - 8 })
    doc.font('head').fontSize(18).fillColor(C.onDark).text(value === null ? '—' : String(value), x, y + 14, { width: step - 8 })
    doc.rect(x, y + 42, bar, 3).fill(C.track)
    if (value !== null) doc.rect(x, y + 42, (bar * value) / 100, 3).fill(C.ultraLight)
    x += step
  }
  if (score !== null) doc.font('regular').fontSize(12).fillColor(C.onDark).text(t.meaning(score), 50, y + 66, { width: 470 })
}

// Дуга окружности как SVG-путь (pdfkit рисует path)
function arcPath(cx, cy, r, a0, a1) {
  const x0 = cx + r * Math.cos(a0); const y0 = cy + r * Math.sin(a0)
  const x1 = cx + r * Math.cos(a1); const y1 = cy + r * Math.sin(a1)
  const large = a1 - a0 > Math.PI ? 1 : 0
  return `M ${x0} ${y0} A ${r} ${r} 0 ${large} 1 ${x1} ${y1}`
}

function buildAuditPdf(audit, lang, stream) {
  const t = L[lang] || L.ru
  const report = audit.fullReport || {}
  const doc = new PDFDocument({ size: 'A4', margins: { top: 60, bottom: 60, left: 56, right: 56 }, bufferPages: true, info: { Title: `${t.title}: ${audit.url}` } })
  setupFonts(doc)
  doc.pipe(stream)

  const left = doc.page.margins.left
  const width = doc.page.width - left - doc.page.margins.right
  const ensure = h => { if (doc.y + h > doc.page.height - doc.page.margins.bottom) doc.addPage() }

  const section = (title, icon) => {
    doc.addPage()
    const iconPath = icon && asset(`${icon}.png`)
    if (iconPath) doc.image(iconPath, left, doc.y - 4, { width: 34 })
    doc.font('head').fontSize(17).fillColor(C.ultra).text(title, left + (iconPath ? 44 : 0), doc.y + 4, { width: width - 44 })
    doc.moveDown(0.9)
    doc.x = left
  }
  const para = (text, opts = {}) => {
    if (!text) return
    doc.font('regular').fontSize(10.5).fillColor(opts.color || C.ink2).text(str(text), left + (opts.indent || 0), doc.y, { width: width - (opts.indent || 0), lineGap: 2 })
    doc.moveDown(opts.gap ?? 0.6)
  }
  const label = (text, indent = 0) => {
    doc.font('bold').fontSize(8.5).fillColor(C.muted).text(text, left + indent, doc.y, { width: width - indent })
    doc.moveDown(0.15)
  }
  const issue = item => {
    const p = PRIO[priorityKey(item.priorityCode || item.priority)]
    ensure(90)
    const y0 = doc.y
    // Приоритет; у проблем без опоры на данные — пометка «проверить вручную»
    doc.font('bold').fontSize(8.5).fillColor(p.color === C.coralSoft ? '#C8331A' : p.color === C.ultraLight ? C.ultra : p.color).text(`${p[lang] || p.ru}${item.checkManually ? ` · ${t.manual}` : ''}`, left + 14, y0, { width: width - 14 })
    doc.font('bold').fontSize(12.5).fillColor(C.ink).text(str(item.issue || item.problem), left + 14, doc.y + 2, { width: width - 14 })
    doc.rect(left, y0, 4, doc.y - y0).fill(p.color)
    doc.moveDown(0.4)
    for (const [key, val] of [['why', item.explanation], ['impact', item.business_impact], ['todo', item.recommendation], ['resources', item.resources_needed], ['expected', item.expectedResult || item.expected_result], ['evidence', item.evidence]]) {
      if (!val) continue
      ensure(40)
      label(t[key], 14)
      para(val, { indent: 14, gap: 0.45 })
    }
    doc.moveDown(0.6)
  }

  drawCover(doc, audit, t, lang)

  // Главное
  const es = report.executive_summary
  section(t.summary, 'icon-score')
  para(es?.overall_assessment, { color: C.ink })
  const top = es?.top_5_critical_issues || es?.top_7_critical_issues || []
  if (top.length) {
    doc.moveDown(0.4)
    ensure(160) // заголовок не остаётся один внизу страницы
    doc.font('head').fontSize(13).fillColor(C.ink).text(t.issues, left)
    doc.moveDown(0.6)
    top.forEach(issue)
  }

  // Скорость
  section(t.speed, 'icon-speed')
  const m = audit.metrics || {}
  for (const key of METRIC_KEYS) {
    const name = metricName(key, lang, m.ttfbSource)
    const shown = formatMetric(key, m[key], lang) || t.noData
    const y = doc.y
    doc.font('regular').fontSize(10.5).fillColor(C.ink2).text(name, left, y, { width: 260 })
    const yEnd = doc.y
    doc.font('bold').fontSize(10.5).fillColor(C.ink).text(shown, left + 270, y, { width: width - 270 })
    doc.y = Math.max(doc.y, yEnd)
    doc.moveTo(left, doc.y + 4).lineTo(left + width, doc.y + 4).lineWidth(0.5).strokeColor(C.line).stroke()
    doc.moveDown(0.6)
  }
  para(t.metricsNote, { color: C.muted })
  // Новый формат (schemaVersion 2) хранит у технических проблем приоритет и evidence; у старых — всегда «Совет»
  for (const i of report.technical_audit?.issues || []) issue({ ...i, issue: i.problem || i.issue, priority: report.schemaVersion >= 2 ? i.priority : 'advice' })

  // SEO и UX
  for (const [key, title, icon] of [['seo_audit', t.seo, 'icon-seo'], ['ux_ui_audit', t.ux, 'icon-button']]) {
    const sec = report[key]
    if (!sec) continue
    section(title, icon)
    if (sec.status || sec.score != null) para(`${sec.status || ''}${sec.score != null ? `${sec.status ? ' · ' : ''}${sec.score}/100` : ''}`, { color: C.ink })
    ;(sec.issues || []).forEach(issue)
  }

  // Безопасность
  const s = report.security_audit
  if (s?.summary) {
    section(t.security, 'icon-security')
    para(`${s.summary.overallScore}/100 · ${str(s.summary.status)}`, { color: C.ink })
    for (const d of [...(s.ssl?.details || []), s.vulnerabilities?.cookies?.status, s.vulnerabilities?.xss?.status, s.vulnerabilities?.sql?.status, ...(s.privacyPolicy?.details || [])].filter(Boolean)) para(`• ${d}`, { gap: 0.2 })
    // Заголовки безопасности: каждый отдельной строкой с отметкой есть/нет
    const hdrs = headerRows(s, audit.url, lang)
    if (hdrs.length) {
      label(t.secHeaders)
      for (const h of hdrs) {
        const y = doc.y
        doc.font('bold').fontSize(9.5).fillColor(h.present ? C.ultra : '#C8331A').text(h.present ? t.has : t.hasNot, left, y, { width: 40 })
        doc.font('regular').fontSize(10).fillColor(C.ink).text(`${h.name}${h.purpose ? ` — ${h.purpose}` : ''}`, left + 44, y, { width: width - 44 })
        doc.moveDown(0.25)
      }
    }
    doc.moveDown(0.4)
    for (const c of s.summary.criticalIssues || []) issue({ issue: c, priority: 'urgent' })
    for (const r of s.summary.recommendations || []) para(`— ${r}`, { gap: 0.2 })
  }

  // План и прогноз
  if (report.prioritization || report.roadmap || report.forecast) {
    section(t.plan, 'icon-plan')
    if (report.prioritization) { label(t.prioritization); para(report.prioritization) }
    if (report.roadmap) { label(t.roadmap); para(report.roadmap) }
    const f = report.forecast
    if (f) {
      label(`${t.forecast} (${lang === 'en' ? 'AI estimate' : 'оценка ИИ'})`)
      if (typeof f === 'object' && f.isEstimate) {
        // Новый формат: текст прогноза и диапазон, всегда с пометкой «оценка»
        if (f.text) para(f.text)
        if (f.range) para(`${t.range}: ${str(f.range)}`)
      } else if (typeof f === 'object') {
        for (const [k, v] of [['traffic', f.traffic_growth], ['conversion', f.conversion_growth], ['timeline', f.timeline]]) if (v) para(`${t[k]}: ${str(v)}`)
      } else para(f)
    }
  }

  // Подвал с номерами страниц (кроме обложки)
  const range = doc.bufferedPageRange()
  for (let i = range.start + 1; i < range.start + range.count; i++) {
    doc.switchToPage(i)
    const bottom = doc.page.margins.bottom
    doc.page.margins.bottom = 0
    doc.font('regular').fontSize(8).fillColor(C.muted)
      .text(`${t.footer} · ${t.page} ${i + 1}/${range.count}`, left, doc.page.height - 34, { width, align: 'center' })
    doc.page.margins.bottom = bottom
  }
  doc.end()
}

module.exports = { buildAuditPdf, subscores, priorityKey }
