<template>
  <!-- ym-hide-content: Вебвизор не пишет содержимое отчёта (данные чужого сайта) -->
  <div class="ai report-page ym-hide-content" :lang="locale">
    <!-- Верхняя панель -->
    <header class="bar">
      <div class="wrap bar-row">
        <router-link :to="shared ? '/' : '/dashboard'" class="logo">AI CRO Auditor</router-link>
        <router-link v-if="!shared" to="/dashboard" class="bar-link">{{ t('report.allAudits') }}</router-link>
        <router-link v-else to="/" class="bar-link">{{ t('report.home') }}</router-link>
      </div>
    </header>

    <!-- Загрузка -->
    <div v-if="loading" class="state wrap"><span class="spinner" aria-hidden="true"></span><p>{{ t('report.loading') }}</p></div>

    <!-- Идёт проверка -->
    <section v-else-if="audit && audit.status === 'processing'" class="state-card">
      <div class="wrap narrow">
        <span class="spinner" aria-hidden="true"></span>
        <h1>{{ t('report.progress.title') }}</h1>
        <p class="domain-sm">{{ domain }}</p>
        <ol class="progress">
          <li v-for="(step, i) in progressSteps" :key="i" :class="{ done: i < progressIndex, active: i === progressIndex }">{{ step }}</li>
        </ol>
        <p class="muted-dark">{{ t('report.progress.elapsed') }}: <span class="tnum">{{ elapsedLabel }}</span></p>
        <p class="muted-dark">{{ t('report.progress.hint') }}</p>
      </div>
    </section>

    <!-- Ошибка -->
    <section v-else-if="audit && audit.status === 'failed'" class="state-card">
      <div class="wrap narrow">
        <h1>{{ t('report.failed.title') }}</h1>
        <p class="domain-sm">{{ domain }}</p>
        <p class="on-dark">{{ failedReason }}</p>
        <p class="refund">{{ t('report.failed.refunded') }}</p>
        <router-link to="/dashboard" class="btn btn-coral">{{ t('report.failed.retry') }}</router-link>
      </div>
    </section>

    <!-- Отчёт -->
    <template v-else-if="audit">
      <section class="cover" aria-labelledby="cover-h">
        <picture class="cover-media" aria-hidden="true">
          <source type="image/avif" srcset="/landing/ai/final-768.avif 768w, /landing/ai/final-1024.avif 1024w, /landing/ai/final-1536.avif 1536w" sizes="(max-width: 767px) 100vw, 60vw" />
          <img src="/landing/ai/final-1024.webp" srcset="/landing/ai/final-768.webp 768w, /landing/ai/final-1024.webp 1024w, /landing/ai/final-1536.webp 1536w" sizes="(max-width: 767px) 100vw, 60vw" width="1536" height="864" alt="" decoding="async" />
        </picture>
        <div class="wrap cover-grid">
          <div class="cover-text">
            <p class="kicker">{{ t('report.title') }}</p>
            <h1 id="cover-h">{{ domain }}</h1>
            <p class="date">{{ t('report.checked') }}: {{ dateLabel }}</p>
            <p v-if="shared" class="shared-note">{{ t('report.sharedNote') }}</p>

            <div class="actions">
              <button type="button" class="btn btn-coral" :disabled="pdfLoading" @click="downloadPdf">{{ pdfLoading ? t('report.pdfLoading') : t('report.pdf') }}</button>
              <button v-if="!shared" type="button" class="btn btn-glass" :disabled="shareLoading" @click="share">{{ shareLoading ? t('report.shareLoading') : t('report.share') }}</button>
            </div>
            <p v-if="pdfError" class="msg err" role="alert">{{ pdfError }}</p>
            <div v-if="shareUrl" class="share-box">
              <label for="share-url">{{ shareCopied ? t('report.shareCopied') : t('report.shareReady') }}</label>
              <input id="share-url" :value="shareUrl" readonly @focus="e => e.target.select()" />
              <button type="button" class="link-btn" @click="revoke">{{ t('report.shareRevoke') }}</button>
            </div>
            <p v-if="shareMsg" class="msg" role="status">{{ shareMsg }}</p>
          </div>

          <div class="score-card">
            <div class="ring" role="img" :aria-label="`${score ?? '—'} ${t('report.outOf')}`">
              <svg viewBox="0 0 140 140" aria-hidden="true">
                <circle cx="70" cy="70" r="60" class="ring-track" />
                <circle cx="70" cy="70" r="60" class="ring-arc" :stroke-dasharray="ringLen" :stroke-dashoffset="ringLen * (1 - (score || 0) / 100)" transform="rotate(-90 70 70)" />
              </svg>
              <span class="ring-num" aria-hidden="true">{{ score ?? '—' }}</span>
              <span class="ring-of" aria-hidden="true">{{ t('report.outOf') }}</span>
            </div>
            <ul class="subs">
              <li v-for="s in subs" :key="s.key">
                <span class="sub-label">{{ t(`report.sub.${s.key}`) }}</span>
                <span class="sub-bar" aria-hidden="true"><span :style="{ width: (s.value ?? 0) + '%' }"></span></span>
                <span class="sub-val tnum">{{ s.value ?? '—' }}</span>
              </li>
            </ul>
            <p v-if="score !== null" class="meaning">{{ meaning }}</p>
          </div>
        </div>
      </section>

      <div class="body">
        <div class="wrap body-grid">
          <!-- Оглавление -->
          <nav class="toc" :aria-label="t('report.toc')">
            <a v-for="s in sections" :key="s.id" :href="`#${s.id}`" :class="{ active: activeSection === s.id }" @click.prevent="goTo(s.id)">
              <img :src="`/landing/ai/${s.icon}-240.webp`" width="28" height="28" alt="" loading="lazy" />
              <span>{{ t(`report.sections.${s.key}`) }}</span>
            </a>
          </nav>

          <div class="content">
            <!-- Главное -->
            <section v-if="report" id="summary" class="sec">
              <h2><img src="/landing/ai/icon-score-240.webp" width="44" height="44" alt="" />{{ t('report.sections.summary') }}</h2>
              <p v-for="(p, i) in paragraphs(report.executive_summary?.overall_assessment)" :key="i" class="prose">{{ p }}</p>
              <h3 v-if="topIssues.length" class="sub-h">{{ t('report.keyIssues') }}</h3>
              <IssueCard v-for="(it, i) in topIssues" :key="'top' + i" :issue="it" />
            </section>

            <!-- Скорость -->
            <section id="speed" class="sec">
              <h2><img src="/landing/ai/icon-speed-240.webp" width="44" height="44" alt="" loading="lazy" />{{ t('report.sections.speed') }}</h2>
              <ul class="metrics">
                <li v-for="m in metricRows" :key="m.key" :class="'m-' + m.state">
                  <span class="m-name">{{ m.name }}</span>
                  <span class="m-val tnum">{{ m.display }}</span>
                  <span class="m-state">{{ t(`report.metricState.${m.state}`) }}</span>
                  <span class="m-norm">{{ m.norm }}</span>
                </li>
              </ul>
              <p class="note">{{ t('report.metricsNote') }}</p>
              <template v-if="techIssues.length">
                <h3 class="sub-h">{{ t('report.techIssues') }}</h3>
                <IssueCard v-for="(it, i) in techIssues" :key="'tech' + i" :issue="it" />
              </template>
            </section>

            <!-- SEO и UX -->
            <section v-for="blk in auditBlocks" :id="blk.id" :key="blk.id" class="sec">
              <h2><img :src="`/landing/ai/${blk.icon}-240.webp`" width="44" height="44" alt="" loading="lazy" />{{ t(`report.sections.${blk.key}`) }}</h2>
              <p v-if="blk.data.status || blk.data.score != null" class="status-line">
                <span v-if="blk.data.score != null" class="pill tnum">{{ blk.data.score }}/100</span>
                <span v-if="blk.data.status">{{ blk.data.status }}</span>
              </p>
              <IssueCard v-for="(it, i) in blk.issues" :key="blk.id + i" :issue="it" />
            </section>

            <!-- Безопасность -->
            <section v-if="sec?.summary" id="security" class="sec">
              <h2><img src="/landing/ai/icon-security-240.webp" width="44" height="44" alt="" loading="lazy" />{{ t('report.sections.security') }}</h2>
              <p class="status-line"><span class="pill tnum">{{ sec.summary.overallScore }}/100</span><span>{{ sec.summary.status }}</span></p>
              <IssueCard v-for="(c, i) in sec.summary.criticalIssues || []" :key="'sc' + i" :issue="{ key: 'urgent', title: c }" />
              <div class="sec-grid">
                <div>
                  <h3>{{ t('report.security.ssl') }}</h3>
                  <p>{{ sec.ssl?.isValid ? t('report.security.valid') : t('report.security.invalid') }}</p>
                  <p v-if="sec.ssl?.expiresIn != null" class="muted">{{ t('report.security.days', { n: sec.ssl.expiresIn }) }}</p>
                </div>
                <div v-if="sec.vulnerabilities?.cookies">
                  <h3>{{ t('report.security.cookies') }}</h3>
                  <p>{{ sec.vulnerabilities.cookies.status }}</p>
                </div>
                <div>
                  <h3>{{ t('report.security.policy') }}</h3>
                  <p>{{ sec.privacyPolicy?.hasPolicy ? t('report.security.found') : t('report.security.missing') }}</p>
                  <a v-if="sec.privacyPolicy?.url" :href="sec.privacyPolicy.url" target="_blank" rel="noopener noreferrer nofollow">{{ t('report.security.open') }}</a>
                </div>
              </div>
              <template v-if="secHeaders.length">
                <h3 class="sub-h">{{ t('report.security.headersList') }}</h3>
                <ul class="hdr-list">
                  <li v-for="h in secHeaders" :key="h.name" :class="h.present ? 'is-yes' : 'is-no'">
                    <span class="hdr-mark">{{ h.present ? t('report.security.yes') : t('report.security.no') }}</span>
                    <code class="hdr-name">{{ h.name }}</code>
                    <span class="hdr-purpose">{{ h.purpose }}</span>
                  </li>
                </ul>
              </template>
              <template v-if="sec.summary.recommendations?.length">
                <h3 class="sub-h">{{ t('report.security.recs') }}</h3>
                <ul class="recs"><li v-for="r in sec.summary.recommendations" :key="r">{{ r }}</li></ul>
              </template>
            </section>

            <!-- План и прогноз -->
            <section v-if="report && (report.prioritization || report.roadmap || report.forecast)" id="plan" class="sec">
              <h2><img src="/landing/ai/icon-plan-240.webp" width="44" height="44" alt="" loading="lazy" />{{ t('report.sections.plan') }}</h2>
              <template v-if="report.prioritization">
                <h3 class="sub-h">{{ t('report.plan.priorities') }}</h3>
                <p v-for="(p, i) in paragraphs(report.prioritization)" :key="'pr' + i" class="prose">{{ p }}</p>
              </template>
              <template v-if="report.roadmap">
                <h3 class="sub-h">{{ t('report.plan.roadmap') }}</h3>
                <p v-for="(p, i) in paragraphs(report.roadmap)" :key="'rm' + i" class="prose">{{ p }}</p>
              </template>
              <template v-if="report.forecast">
                <h3 class="sub-h">{{ t('report.plan.forecast') }}</h3>
                <dl v-if="typeof report.forecast === 'object'" class="forecast">
                  <template v-for="f in forecastRows" :key="f.key"><dt>{{ t(`report.plan.${f.key}`) }}</dt><dd>{{ f.value }}</dd></template>
                </dl>
                <p v-else class="prose">{{ report.forecast }}</p>
              </template>
            </section>

            <!-- Старый формат отчёта -->
            <section v-if="!report && audit.recommendations?.length" class="sec">
              <h2>{{ t('report.legacy') }}</h2>
              <IssueCard v-for="(r, i) in audit.recommendations" :key="'lg' + i" :issue="{ key: priorityKey(r.priority), title: r.category, why: r.description, todo: r.suggestion }" />
            </section>
          </div>
        </div>
      </div>
    </template>

    <!-- Не найден -->
    <div v-else class="state wrap">
      <p>{{ t('report.notFound') }}</p>
      <router-link :to="shared ? '/' : '/dashboard'" class="btn btn-line">{{ t('report.back') }}</router-link>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, h, defineComponent } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import axios from 'axios'
import '../components/landing/ai.css'
import { useStore } from '../store'
import { downloadAuditPdf, downloadSharedPdf, apiErrorMessage } from '../api'
import { toMs, formatMetric, metricName, METRIC_KEYS } from '../utils/metricFormat'
import { headerRows } from '../utils/securityHeaders'
import { reachGoalOnce } from '../metrika'

const { t, locale } = useI18n()
const route = useRoute()
const store = useStore()

const shared = computed(() => !!route.params.token)
const audit = ref(null)
const loading = ref(true)
const now = ref(Date.now())
let pollTimer = null
let clockTimer = null
let unmounted = false

// ===== Данные =====
const report = computed(() => {
  const r = audit.value?.fullReport
  return r && Object.keys(r).length ? r : null
})
const sec = computed(() => report.value?.security_audit || null)
const secHeaders = computed(() => headerRows(sec.value, audit.value?.url, locale.value === 'en' ? 'en' : 'ru'))
const domain = computed(() => (audit.value?.url || '').replace(/^https?:\/\//, '').replace(/\/$/, ''))
const score = computed(() => (typeof audit.value?.score === 'number' ? Math.round(audit.value.score) : null))
const ringLen = 2 * Math.PI * 60
const dateLabel = computed(() => audit.value ? new Date(audit.value.createdAt).toLocaleDateString(locale.value === 'en' ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : '')
const num = v => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)
// Подоценки считает сервер (backend/utils/subscores.js) — те же, что в PDF
const subs = computed(() => (Array.isArray(audit.value?.subscores) ? audit.value.subscores : []).map(s => ({ key: s.key, value: num(s.value) })))
const meaning = computed(() => {
  const s = score.value
  return t(`report.meaning.${s >= 90 ? 'top' : s >= 75 ? 'good' : s >= 50 ? 'mid' : 'low'}`)
})

const str = v => (v == null ? '' : typeof v === 'string' ? v : typeof v === 'object' ? Object.values(v).map(str).filter(Boolean).join('\n\n') : String(v))
const paragraphs = v => str(v).split(/\n{2,}|\n(?=\S)/).map(s => s.trim()).filter(Boolean)
const priorityKey = p => { const s = String(p || '').toLowerCase(); return /crit|срочн|критич/.test(s) ? 'urgent' : /high|важн|высок/.test(s) ? 'important' : 'advice' }
const toIssue = i => ({
  key: priorityKey(i.priority), title: str(i.issue || i.problem), why: str(i.explanation), impact: str(i.business_impact),
  todo: str(i.recommendation), resources: str(i.resources_needed), expected: str(i.expectedResult || i.expected_result),
  evidence: str(i.evidence), manual: i.checkManually === true
})
const topIssues = computed(() => (report.value?.executive_summary?.top_5_critical_issues || report.value?.executive_summary?.top_7_critical_issues || []).map(toIssue))
// В новом формате (schemaVersion 2) у технических проблем свой приоритет, в старом — всегда «Совет»
const techIssues = computed(() => (report.value?.technical_audit?.issues || []).map(i => ({ ...toIssue(i), ...(report.value?.schemaVersion >= 2 ? {} : { key: 'advice' }) })))
const auditBlocks = computed(() => [['seo', 'seo_audit', 'icon-seo'], ['ux', 'ux_ui_audit', 'icon-button']]
  .filter(([, k]) => report.value?.[k])
  .map(([key, k, icon]) => ({ id: key, key, icon, data: report.value[k], issues: (report.value[k].issues || []).map(toIssue) })))
const forecastRows = computed(() => {
  const f = report.value?.forecast || {}
  // Новый формат: текст и ожидаемое изменение, всегда как оценка
  if (f.isEstimate) return [['text', f.text], ['range', f.range]].filter(([, v]) => v).map(([key, v]) => ({ key, value: str(v) }))
  return [['traffic', f.traffic_growth], ['conversion', f.conversion_growth], ['timeline', f.timeline]].filter(([, v]) => v).map(([key, v]) => ({ key, value: str(v) }))
})

// Метрики: единый формат (LCP и FCP в секундах, INP и TTFB в миллисекундах), состояние относительно норм Google.
// TTFB: field — реальные пользователи (CrUX), иначе лабораторный ответ сервера без сетевой задержки (норма Lighthouse 600 мс)
const SCORE_KEYS = ['performance', 'accessibility', 'bestPractices', 'seo']
const metricRows = computed(() => {
  const m = audit.value?.metrics || {}
  const lang = locale.value === 'en' ? 'en' : 'ru'
  const field = m.ttfbSource === 'field'
  const limits = { lcp: [2500, 4000], inp: [200, 500], ttfb: field ? [800, 1800] : [600, 1800], fcp: [1800, 3000] }
  return METRIC_KEYS.map(key => {
    const display = formatMetric(key, m[key], lang)
    let state = 'none'
    if (display != null) {
      if (SCORE_KEYS.includes(key)) state = m[key] >= 90 ? 'good' : m[key] >= 50 ? 'mid' : 'bad'
      else if (key === 'cls') { const c = parseFloat(String(m.cls).replace(',', '.')); state = c <= 0.1 ? 'good' : c <= 0.25 ? 'mid' : 'bad' }
      else { const ms = toMs(m[key]); const [good, poor] = limits[key]; state = ms <= good ? 'good' : ms <= poor ? 'mid' : 'bad' }
    }
    const norm = SCORE_KEYS.includes(key) ? 'score' : key === 'ttfb' && !field ? 'ttfbLab' : key
    return { key, name: metricName(key, lang, m.ttfbSource), display: display ?? '—', state, norm: t(`report.norms.${norm}`) }
  })
})

const sections = computed(() => [
  report.value && { id: 'summary', key: 'summary', icon: 'icon-score' },
  { id: 'speed', key: 'speed', icon: 'icon-speed' },
  ...auditBlocks.value.map(b => ({ id: b.id, key: b.key, icon: b.icon })),
  sec.value?.summary && { id: 'security', key: 'security', icon: 'icon-security' },
  report.value && (report.value.prioritization || report.value.roadmap || report.value.forecast) && { id: 'plan', key: 'plan', icon: 'icon-plan' }
].filter(Boolean))

// ===== Карточка проблемы =====
const IssueCard = defineComponent({
  props: { issue: { type: Object, required: true } },
  setup(props) {
    const open = ref(false)
    return () => {
      const i = props.issue
      const details = [['why', i.why], ['impact', i.impact], ['todo', i.todo], ['resources', i.resources], ['expected', i.expected], ['evidence', i.evidence]].filter(([, v]) => v)
      const hasMore = details.length > 1 || (details[0] && details[0][1].length > 240)
      return h('article', { class: ['issue', `p-${i.key}`, { open: open.value }] }, [
        h('p', { class: 'prio' }, [t(`report.priority.${i.key}`), i.manual ? h('span', { class: 'manual' }, t('report.manual')) : null]),
        h('h3', { class: 'issue-title' }, i.title),
        details.length ? h('div', { class: 'issue-body' }, (open.value ? details : details.slice(0, 1)).map(([k, v]) => h('div', { class: 'issue-part' }, [
          h('p', { class: 'part-label' }, t(`report.labels.${k}`)),
          h('p', { class: ['part-text', { clip: !open.value }] }, v)
        ]))) : null,
        hasMore ? h('button', { type: 'button', class: 'more', 'aria-expanded': String(open.value), onClick: () => { open.value = !open.value } }, open.value ? t('report.less') : t('report.more')) : null
      ])
    }
  }
})

// ===== Оглавление: подсветка текущего раздела =====
const activeSection = ref('summary')
let tocObserver = null
const watchSections = () => {
  tocObserver?.disconnect()
  if (typeof IntersectionObserver === 'undefined') return
  tocObserver = new IntersectionObserver(entries => {
    const visible = entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
    if (visible[0]) activeSection.value = visible[0].target.id
  }, { rootMargin: '-20% 0px -70% 0px' })
  setTimeout(() => sections.value.forEach(s => { const el = document.getElementById(s.id); if (el) tocObserver.observe(el) }), 0)
}
const goTo = id => {
  const el = document.getElementById(id)
  if (!el) return
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 16, behavior: smooth ? 'smooth' : 'auto' })
  history.replaceState(null, '', `#${id}`)
}

// ===== Прогресс проверки =====
const progressSteps = computed(() => ['crawl', 'metrics', 'ai', 'report'].map(k => t(`report.progress.steps.${k}`)))
const elapsedSec = computed(() => audit.value ? Math.max(0, Math.round((now.value - new Date(audit.value.createdAt)) / 1000)) : 0)
const progressIndex = computed(() => { const s = elapsedSec.value; return s < 20 ? 0 : s < 60 ? 1 : s < 240 ? 2 : 3 })
const elapsedLabel = computed(() => `${Math.floor(elapsedSec.value / 60)}:${String(elapsedSec.value % 60).padStart(2, '0')}`)
const failedReason = computed(() => {
  const key = `report.failed.reasons.${audit.value?.errorCode}`
  const msg = t(key)
  return msg !== key ? msg : t('report.failed.reasons.internal')
})

const stopPolling = () => { clearTimeout(pollTimer); clearInterval(clockTimer); clockTimer = null }
const schedulePoll = () => {
  clearTimeout(pollTimer)
  if (unmounted || audit.value?.status !== 'processing') { stopPolling(); return }
  if (!clockTimer) clockTimer = setInterval(() => { now.value = Date.now() }, 1000)
  pollTimer = setTimeout(() => load({ silent: true }), 4000)
}

const load = async ({ silent = false } = {}) => {
  if (!silent) loading.value = true
  try {
    const res = shared.value
      ? await axios.get(`/api/audit/shared/${encodeURIComponent(route.params.token)}`)
      : await axios.get(`/api/audit/${route.params.id}`)
    const wasProcessing = audit.value?.status === 'processing'
    audit.value = res.data
    // «Отчёт готов» — владельцу, один раз на аудит: при переходе из «в работе» или если аудит свежий (меньше часа)
    if (!shared.value && res.data.status === 'done' && (wasProcessing || Date.now() - new Date(res.data.createdAt) < 3600e3)) {
      reachGoalOnce('audit_done', res.data._id)
    }
    if (res.data.shareToken) shareUrl.value = `${window.location.origin}/r/${res.data.shareToken}`
    if (wasProcessing && res.data.status !== 'processing' && !shared.value) store.fetchProfile().catch(() => {})
  } catch (err) {
    if (!silent || err.response?.status === 404) audit.value = null
  } finally {
    loading.value = false
    schedulePoll()
    if (audit.value?.status === 'done' || audit.value?.status === undefined) watchSections()
  }
}

// ===== PDF и ссылка =====
const pdfLoading = ref(false)
const pdfError = ref('')
const downloadPdf = async () => {
  pdfLoading.value = true
  pdfError.value = ''
  try {
    if (shared.value) await downloadSharedPdf(route.params.token, locale.value)
    else await downloadAuditPdf(audit.value._id, locale.value)
  } catch {
    pdfError.value = t('report.pdfError')
  } finally {
    pdfLoading.value = false
  }
}

const shareUrl = ref('')
const shareLoading = ref(false)
const shareCopied = ref(false)
const shareMsg = ref('')
const share = async () => {
  shareLoading.value = true
  shareMsg.value = ''
  try {
    const res = await axios.post(`/api/audit/${audit.value._id}/share`)
    shareUrl.value = `${window.location.origin}/r/${res.data.token}`
    try { await navigator.clipboard.writeText(shareUrl.value); shareCopied.value = true } catch { shareCopied.value = false }
  } catch (err) {
    shareMsg.value = `${t('report.shareError')} ${apiErrorMessage(err, t)}`
  } finally {
    shareLoading.value = false
  }
}
const revoke = async () => {
  try {
    await axios.delete(`/api/audit/${audit.value._id}/share`)
    shareUrl.value = ''
    shareCopied.value = false
    shareMsg.value = t('report.shareRevoked')
  } catch (err) {
    shareMsg.value = apiErrorMessage(err, t)
  }
}

// Отчёты (в том числе публичные /r/:token) не индексируем
const robotsMeta = typeof document !== 'undefined' ? document.querySelector('meta[name="robots"]') : null
const robotsBefore = robotsMeta?.getAttribute('content')
onMounted(() => { robotsMeta?.setAttribute('content', 'noindex, nofollow'); load() })
onUnmounted(() => {
  unmounted = true; stopPolling(); tocObserver?.disconnect()
  if (robotsMeta && robotsBefore != null) robotsMeta.setAttribute('content', robotsBefore)
})
watch(() => [route.params.id, route.params.token], () => { stopPolling(); audit.value = null; shareUrl.value = ''; load() })
</script>

<style scoped>
.report-page { min-height: 100vh; background: var(--mist);
  /* фирменные шрифты с подменой (swap): страница рисуется JS, optional оставил бы запасной */
  --head: 'Unbounded Swap', 'Unbounded Fallback', system-ui, sans-serif;
  --text: 'Golos Text Swap', 'Golos Fallback', system-ui, sans-serif;
}
.tnum { font-variant-numeric: tabular-nums; }

/* Верхняя панель */
.bar { background: var(--night); border-bottom: 1px solid #1d2140; }
.bar-row { display: flex; align-items: center; justify-content: space-between; height: 64px; }
.logo { font: 700 16px/1 var(--head); color: var(--white); text-decoration: none; }
.bar-link { color: var(--on-dark-2); text-decoration: none; font-size: 16px; }
.bar-link:hover { color: var(--white); }

/* Состояния */
.state { padding: 96px 0; display: flex; flex-direction: column; align-items: flex-start; gap: 18px; color: var(--ink-2); }
.state-card { background: radial-gradient(120% 90% at 70% 0%, #1b1d7a 0%, var(--night) 62%); color: var(--on-dark); padding: clamp(64px, 10vw, 120px) 0; min-height: calc(100vh - 64px); }
.narrow { max-width: 720px; }
.state-card h1 { font-size: clamp(28px, 4vw, 44px); line-height: 1.1; letter-spacing: -0.03em; margin: 22px 0 8px; }
.domain-sm { color: var(--on-dark-2); margin-bottom: 26px; overflow-wrap: anywhere; }
.on-dark { color: var(--on-dark); margin-bottom: 12px; }
.muted-dark { color: var(--on-dark-2); font-size: 15px; margin-top: 8px; }
.refund { color: #ffb4a6; font-weight: 600; margin-bottom: 26px; }
.progress { list-style: none; margin: 0 0 22px; padding: 0; display: grid; gap: 10px; }
.progress li { position: relative; padding-left: 28px; color: #6f74a8; }
.progress li::before { content: ''; position: absolute; left: 4px; top: 8px; width: 10px; height: 10px; border-radius: 50%; box-shadow: inset 0 0 0 2px currentColor; }
.progress li.done { color: var(--on-dark-2); }
.progress li.done::before { background: var(--ultra-light, #8f8ff7); box-shadow: none; }
.progress li.active { color: var(--white); font-weight: 600; }
.progress li.active::before { background: var(--coral); box-shadow: 0 0 12px rgba(255, 90, 60, 0.8); }
.spinner { width: 34px; height: 34px; border-radius: 50%; border: 3px solid rgba(143, 143, 247, 0.3); border-top-color: #8f8ff7; animation: spin 0.9s linear infinite; display: inline-block; }
@keyframes spin { to { transform: rotate(360deg); } }

/* Обложка */
.cover { position: relative; overflow: hidden; background: var(--night); color: var(--on-dark); }
.cover-media { position: absolute; inset: 0 0 0 auto; width: 58%; }
.cover-media img { width: 100%; height: 100%; object-fit: cover; object-position: 60% 50%; display: block; opacity: 0.55; }
.cover::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, var(--night) 34%, rgba(11, 13, 26, 0.55) 60%, rgba(11, 13, 26, 0.2) 100%); }
.cover-grid { position: relative; z-index: 1; display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 0.8fr); gap: 48px; align-items: center; padding-top: clamp(48px, 7vw, 88px); padding-bottom: clamp(48px, 7vw, 88px); }
.kicker { color: var(--on-dark-2); font-size: 16px; }
.cover h1 { font-size: clamp(30px, 4.6vw, 58px); line-height: 1.04; letter-spacing: -0.035em; margin: 10px 0 12px; color: var(--white); overflow-wrap: anywhere; }
.date { color: var(--on-dark-2); }
.shared-note { color: var(--on-dark-2); font-size: 14px; margin-top: 6px; }
.actions { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 30px; }
.btn-glass { background: rgba(255, 255, 255, 0.08); color: var(--white); box-shadow: inset 0 0 0 1.5px rgba(185, 189, 227, 0.4); }
.btn-glass:hover { background: rgba(255, 255, 255, 0.16); }
.btn:disabled { opacity: 0.6; cursor: wait; }
.msg { margin-top: 12px; color: var(--on-dark-2); font-size: 15px; }
.msg.err { color: #ffb4a6; }
.share-box { margin-top: 16px; display: grid; gap: 8px; max-width: 520px; }
.share-box label { color: var(--on-dark-2); font-size: 14px; }
.share-box input { height: 44px; padding: 0 14px; border-radius: 12px; border: 0; background: rgba(255, 255, 255, 0.95); color: var(--ink); font: 400 15px/1 var(--text); }
.link-btn { justify-self: start; background: none; border: 0; padding: 4px 0; color: var(--on-dark-2); text-decoration: underline; cursor: pointer; font: inherit; font-size: 14px; }

/* Карточка оценки — «стекло» */
.score-card { padding: 28px; border-radius: 28px; background: rgba(255, 255, 255, 0.06); box-shadow: inset 0 0 0 1px rgba(185, 189, 227, 0.22), 0 30px 60px rgba(0, 0, 0, 0.35); backdrop-filter: blur(10px); }
.ring { position: relative; width: 150px; height: 150px; margin: 0 auto 22px; }
.ring svg { width: 100%; height: 100%; display: block; }
.ring-track { fill: none; stroke: rgba(185, 189, 227, 0.18); stroke-width: 10; }
.ring-arc { fill: none; stroke: #8f8ff7; stroke-width: 10; stroke-linecap: round; }
.ring-num { position: absolute; inset: 0; display: grid; place-items: center; font: 700 44px/1 var(--head); color: var(--white); letter-spacing: -0.03em; padding-bottom: 14px; }
.ring-of { position: absolute; left: 0; right: 0; top: 64%; text-align: center; color: var(--on-dark-2); font-size: 13px; }
.subs { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.subs li { display: grid; grid-template-columns: 110px minmax(0, 1fr) 30px; gap: 12px; align-items: center; font-size: 15px; }
.sub-label { color: var(--on-dark-2); }
.sub-bar { height: 6px; border-radius: 3px; background: rgba(185, 189, 227, 0.18); overflow: hidden; }
.sub-bar span { display: block; height: 100%; background: #8f8ff7; border-radius: 3px; }
.sub-val { text-align: right; font-weight: 600; color: var(--white); }
.meaning { margin-top: 18px; padding-top: 16px; border-top: 1px solid rgba(185, 189, 227, 0.2); color: var(--white); }

/* Тело отчёта */
.body { padding: clamp(36px, 5vw, 64px) 0 96px; }
.body-grid { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 48px; align-items: start; }
.toc { position: sticky; top: 24px; display: grid; gap: 4px; }
.toc a { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-radius: 14px; color: var(--ink-2); text-decoration: none; font-size: 15px; }
.toc a:hover { background: #fff; }
.toc a.active { background: #fff; color: var(--ink); font-weight: 600; box-shadow: inset 0 0 0 1px var(--line); }
.toc img { width: 28px; height: 28px; object-fit: contain; flex: none; }
.content { display: grid; gap: 28px; }
.sec { background: #fff; border-radius: 28px; padding: clamp(24px, 3.5vw, 40px); box-shadow: inset 0 0 0 1px var(--line); scroll-margin-top: 16px; }
.sec h2 { display: flex; align-items: center; gap: 14px; font-size: clamp(24px, 2.6vw, 32px); margin-bottom: 20px; }
.sec h2 img { width: 44px; height: 44px; object-fit: contain; flex: none; }
.sub-h { font-size: 18px; margin: 28px 0 14px; }
.prose { color: var(--ink-2); max-width: 72ch; margin-bottom: 14px; }
.note { color: var(--muted); font-size: 14px; margin-top: 14px; }
.status-line { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; color: var(--ink-2); margin-bottom: 18px; }
.pill { display: inline-block; padding: 4px 12px; border-radius: 999px; background: var(--night); color: var(--white); font-weight: 600; font-size: 15px; }

/* Метрики */
.metrics { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.metrics li { display: grid; gap: 2px; padding: 16px 18px; border-radius: 18px; background: var(--mist); }
.m-name { font-size: 14px; color: var(--muted); }
.m-val { font: 700 24px/1.2 var(--head); letter-spacing: -0.02em; color: var(--ink); }
.m-state { font-size: 14px; font-weight: 600; }
.m-norm { font-size: 13px; color: var(--muted); }
.m-good .m-state { color: var(--ultra); }
.m-mid .m-state { color: #b4451f; }
.m-bad .m-state { color: var(--coral-ink); }
.m-bad { box-shadow: inset 3px 0 0 var(--coral); }
.m-none .m-state { color: var(--muted); }

/* Безопасность */
.hdr-list { list-style: none; padding: 0; margin: 0; border-top: 1px solid var(--line); }
.hdr-list li { display: grid; grid-template-columns: 56px minmax(0, max-content) minmax(0, 1fr); align-items: baseline; gap: 6px 16px; padding: 12px 0; border-bottom: 1px solid var(--line); }
.hdr-mark { justify-self: start; padding: 2px 10px; border-radius: 99px; font-size: 13px; font-weight: 600; }
.is-yes .hdr-mark { background: rgba(47, 47, 228, 0.08); color: var(--ultra); }
.is-no .hdr-mark { background: rgba(255, 90, 60, 0.12); color: #c8331a; }
.hdr-name { font: 500 15px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace; color: var(--ink); overflow-wrap: anywhere; }
.hdr-purpose { color: var(--ink-2); font-size: 15px; }
@media (max-width: 560px) {
  .hdr-list li { grid-template-columns: 56px minmax(0, 1fr); }
  .hdr-purpose { grid-column: 2; }
}
.sec-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 18px; margin-top: 18px; }
.sec-grid > div { padding: 18px; border-radius: 18px; background: var(--mist); }
/* Unbounded широкий: «Конфиденциальности» не влезало в узкую карточку. Переносы по языку страницы (lang у .report-page) */
.sec-grid h3 { font-size: 15px; margin-bottom: 8px; hyphens: auto; -webkit-hyphens: auto; overflow-wrap: anywhere; }
.sec-grid p { color: var(--ink-2); font-size: 15px; }
.sec-grid a { color: var(--ultra); font-size: 15px; }
.muted { color: var(--muted); font-size: 14px; margin-top: 4px; }
.recs { margin: 0; padding-left: 20px; color: var(--ink-2); }
.recs li { margin: 6px 0; }
.forecast { display: grid; grid-template-columns: 140px minmax(0, 1fr); gap: 10px 20px; margin: 0; }
.forecast dt { color: var(--muted); }
.forecast dd { margin: 0; color: var(--ink-2); }

@media (max-width: 980px) {
  .cover-grid { grid-template-columns: 1fr; gap: 32px; }
  .cover-media { width: 100%; }
  .cover::after { background: linear-gradient(180deg, rgba(11, 13, 26, 0.55) 0%, var(--night) 55%); }
  .body-grid { grid-template-columns: 1fr; gap: 20px; }
  .toc { position: sticky; top: 0; z-index: 5; display: flex; gap: 6px; overflow-x: auto; padding: 10px 0; margin: 0 calc(-1 * max(24px, 4vw)); padding-left: max(24px, 4vw); background: var(--mist); scrollbar-width: none; }
  .toc a { flex: none; background: #fff; box-shadow: inset 0 0 0 1px var(--line); }
  .metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 560px) {
  .metrics { grid-template-columns: 1fr; }
  .subs li { grid-template-columns: 96px minmax(0, 1fr) 28px; }
  .forecast { grid-template-columns: 1fr; gap: 4px; }
  .forecast dd { margin-bottom: 10px; }
}
</style>

<style>
/* Карточка проблемы (render-функция, поэтому без scoped) */
.report-page .issue { position: relative; padding: 18px 20px 18px 24px; border-radius: 18px; background: var(--mist); margin-bottom: 12px; }
.report-page .issue::before { content: ''; position: absolute; left: 0; top: 14px; bottom: 14px; width: 4px; border-radius: 0 4px 4px 0; background: var(--prio); }
.report-page .issue.p-urgent { --prio: #ff5a3c; --prio-ink: #c8331a; }
.report-page .issue.p-important { --prio: #ff9b85; --prio-ink: #b4451f; }
.report-page .issue.p-advice { --prio: #8f8ff7; --prio-ink: #2f2fe4; }
.report-page .prio { font-size: 13px; font-weight: 600; color: var(--prio-ink); margin-bottom: 4px; }
.report-page .prio .manual { margin-left: 10px; padding: 1px 9px; border-radius: 99px; font-weight: 500; color: var(--muted); box-shadow: inset 0 0 0 1px var(--line); }
.report-page .issue-title { font: 500 18px/1.35 var(--head); letter-spacing: -0.01em; color: var(--ink); margin: 0; }
.report-page .issue-body { display: grid; gap: 12px; margin-top: 12px; }
.report-page .part-label { font-size: 13px; font-weight: 600; color: var(--muted); margin-bottom: 2px; }
.report-page .part-text { color: var(--ink-2); font-size: 16px; white-space: pre-line; max-width: 72ch; }
.report-page .part-text.clip { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.report-page .more { margin-top: 10px; background: none; border: 0; padding: 4px 0; color: var(--ultra); font: 600 15px/1 var(--text); cursor: pointer; }
.report-page .more:hover { text-decoration: underline; }
</style>
