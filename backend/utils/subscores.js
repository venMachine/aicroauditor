// Подоценки аудита — единственное место, где они считаются.
// Их показывают страница отчёта (поле subscores в ответе API) и PDF, поэтому цифры всегда совпадают.
// Безопасность — только из серверной проверки (securityService), ИИ её не оценивает.
const num = v => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)

function subscores(audit) {
  const r = (audit && audit.fullReport) || {}
  const list = [
    { key: 'ux', value: num(r.ux_ui_audit?.score) },
    { key: 'seo', value: num(r.seo_audit?.score) },
    { key: 'speed', value: num(audit?.metrics?.performance) },
    { key: 'security', value: num(r.security_audit?.summary?.overallScore) }
  ]
  // «Конверсия» есть только в отчётах нового промпта (schemaVersion 2, fullReport.scores.conversion)
  if (r.scores && 'conversion' in r.scores) list.unshift({ key: 'conversion', value: num(r.scores.conversion) })
  return list
}

// Документ аудита для ответа API: обычный объект + готовое поле subscores
function withSubscores(audit) {
  const plain = typeof audit?.toObject === 'function' ? audit.toObject() : { ...audit }
  plain.subscores = subscores(plain)
  return plain
}

module.exports = { subscores, withSubscores }
