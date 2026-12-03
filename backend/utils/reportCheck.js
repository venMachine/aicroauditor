// Проверка ответа ИИ по схеме (services/auditPrompt.js → REPORT_SCHEMA) и раскладка в формат хранения.
// Ошибка проверки = неудачная попытка ИИ, повтор по плану auditRunner.
const PRIORITIES = ['critical', 'important', 'advice']
const LABELS = {
  ru: { critical: 'Срочно', important: 'Важно', advice: 'Совет' },
  // «High» старые читатели отчёта (страница, PDF) понимают как «Важно»
  en: { critical: 'Critical', important: 'High', advice: 'Advice' }
}
const WEIGHTS = { conversion: 0.35, ux: 0.25, speed: 0.2, seo: 0.15, accessibility: 0.05 }
const LIMITS = { topIssues: 5, seo: 4, ux: 4, technical: 5, planWeeks: 4, tasks: 4 }

class ReportError extends Error {
  constructor(message, retryHint = null) {
    super(message)
    this.retryHint = retryHint
  }
}

const text = v => (typeof v === 'string' ? v.trim() : '')
const score = v => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null
}

function checkIssue(raw, withWhy, where) {
  if (!raw || typeof raw !== 'object') throw new ReportError(`${where}: проблема не объект`)
  const issue = {
    priority: PRIORITIES.includes(raw.priority) ? raw.priority : null,
    title: text(raw.title),
    fix: text(raw.fix),
    evidence: text(raw.evidence),
    checkManually: raw.checkManually === true
  }
  if (!issue.priority) throw new ReportError(`${where}: неизвестный приоритет ${raw.priority}`)
  if (!issue.title || !issue.fix) throw new ReportError(`${where}: нет title или fix`)
  if (withWhy) {
    issue.why = text(raw.why)
    issue.effort = text(raw.effort)
  }
  // Без опоры на данные проблема — «проверить вручную» и не может быть срочной
  if (!issue.evidence) issue.checkManually = true
  if (issue.checkManually && issue.priority === 'critical') issue.priority = 'important'
  return issue
}

// Цифры и «исследования» без источника: проценты или ссылки на исследования в why/fix,
// если в evidence нет ни одной цифры; в summary и прогнозе — всегда.
const STATS_RE = /%|исследовани|research|stud(y|ies) (show|found)|according to (google|studies)|по данным google/i
function hasUnsupportedStats(report) {
  for (const i of [...report.topIssues, ...report.seo, ...report.ux, ...report.technical]) {
    if (STATS_RE.test(`${i.why || ''} ${i.fix}`) && !/\d/.test(i.evidence)) return `«${i.title}»`
  }
  if (STATS_RE.test(report.summary)) return 'summary'
  if (STATS_RE.test(`${report.forecast.text} ${report.forecast.range}`)) return 'forecast'
  return null
}

function weightedOverall(scores) {
  let sum = 0
  let weight = 0
  for (const [k, w] of Object.entries(WEIGHTS)) {
    if (scores[k] == null) continue
    sum += scores[k] * w
    weight += w
  }
  return weight ? Math.round(sum / weight) : null
}

// speedScore — реальная оценка PageSpeed: её подставляем вместо оценки модели.
function validateAuditJson(raw, { speedScore = null } = {}) {
  if (!raw || typeof raw !== 'object') throw new ReportError('Отчёт не является объектом')
  if (!raw.scores || typeof raw.scores !== 'object') throw new ReportError('Нет scores')
  const scores = {}
  for (const k of Object.keys(WEIGHTS)) scores[k] = score(raw.scores[k])
  if (scores.conversion === null || scores.ux === null || scores.seo === null) throw new ReportError('Нет оценок conversion, ux или seo')
  scores.speed = score(speedScore)
  // overall считаем сами по весам из промпта: одинаково для всех моделей и без арифметических ошибок
  scores.overall = weightedOverall(scores)

  const summary = text(raw.summary)
  if (!summary) throw new ReportError('Нет summary')
  if (!Array.isArray(raw.topIssues) || raw.topIssues.length < 3) throw new ReportError('В topIssues меньше 3 проблем')
  const list = (key, withWhy) => (Array.isArray(raw[key]) ? raw[key] : []).slice(0, LIMITS[key]).map((x, i) => checkIssue(x, withWhy, `${key}[${i}]`))
  const plan = (Array.isArray(raw.plan) ? raw.plan : []).slice(0, LIMITS.planWeeks)
    .map((w, i) => ({ week: Number.isInteger(w?.week) ? w.week : i + 1, tasks: (Array.isArray(w?.tasks) ? w.tasks : []).map(text).filter(Boolean).slice(0, LIMITS.tasks) }))
    .filter(w => w.tasks.length)
  if (!plan.length) throw new ReportError('Нет плана работ')
  const f = raw.forecast || {}
  const report = {
    scores,
    summary,
    topIssues: list('topIssues', true),
    seo: list('seo', false),
    ux: list('ux', false),
    technical: list('technical', false),
    plan,
    forecast: { isEstimate: true, text: text(f.text), range: text(f.range) }
  }
  const where = hasUnsupportedStats(report)
  if (where) throw new ReportError(`Цифры или исследования без источника: ${where}`, 'no_stats')
  return report
}

// Раскладка в формат, который читают страница отчёта и PDF
// (executive_summary, seo_audit, ux_ui_audit, technical_audit, roadmap, forecast) + новые поля.
function toStoredReport(report, language = 'ru') {
  const L = LABELS[language === 'en' ? 'en' : 'ru']
  const legacy = i => ({
    priority: L[i.priority],
    priorityCode: i.priority,
    issue: i.title,
    problem: i.title,
    explanation: i.why || '',
    recommendation: i.fix,
    resources_needed: i.effort || '',
    evidence: i.evidence,
    checkManually: i.checkManually
  })
  const week = language === 'en' ? 'Week' : 'Неделя'
  return {
    schemaVersion: 2,
    score: report.scores.overall,
    scores: report.scores,
    executive_summary: { overall_assessment: report.summary, top_5_critical_issues: report.topIssues.map(legacy) },
    seo_audit: { score: report.scores.seo, issues: report.seo.map(legacy) },
    ux_ui_audit: { score: report.scores.ux, issues: report.ux.map(legacy) },
    technical_audit: { issues: report.technical.map(legacy) },
    plan: report.plan,
    roadmap: report.plan.map(w => `${week} ${w.week}: ${w.tasks.join('; ')}`).join('\n'),
    forecast: { ...report.forecast, conversion_growth: report.forecast.range || null, timeline: report.forecast.text || null }
  }
}

module.exports = { validateAuditJson, toStoredReport, weightedOverall, hasUnsupportedStats, ReportError, LIMITS, WEIGHTS }
