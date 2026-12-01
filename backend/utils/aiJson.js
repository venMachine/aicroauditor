// Разбор JSON из ответа модели: снимает обёртку ```json, вырезает объект, чинит висячие запятые.
function extractJson(content) {
  if (typeof content !== 'string' || !content.trim()) throw new Error('Пустой ответ модели')
  let text = content.replace(/```(?:json)?/gi, '').trim()
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) throw new Error('В ответе модели нет JSON-объекта')
  text = text.slice(start, end + 1)

  try {
    return JSON.parse(text)
  } catch {
    // Вторая попытка: управляющие символы внутри строк и висячие запятые
    const repaired = text
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/\r?\n|\t/g, ' ')
      .replace(/,\s*([}\]])/g, '$1')
    return JSON.parse(repaired)
  }
}

const clampScore = v => {
  const n = Number(v)
  if (!Number.isFinite(n)) return null
  return Math.max(0, Math.min(100, Math.round(n)))
}

// Минимальная проверка структуры: без оценки и резюме отчёт считаем неудачным.
function validateReport(report) {
  if (!report || typeof report !== 'object') throw new Error('Отчёт не является объектом')
  const score = clampScore(report.score)
  if (score === null) throw new Error('В отчёте нет оценки')
  if (!report.executive_summary || typeof report.executive_summary !== 'object') {
    throw new Error('В отчёте нет executive_summary')
  }
  report.score = score
  for (const key of ['seo_audit', 'ux_ui_audit']) {
    if (report[key] && typeof report[key] === 'object') {
      const s = clampScore(report[key].score)
      if (s === null) delete report[key].score
      else report[key].score = s
      if (!Array.isArray(report[key].issues)) report[key].issues = []
    }
  }
  if (!Array.isArray(report.executive_summary.top_5_critical_issues)) {
    report.executive_summary.top_5_critical_issues = []
  }
  return report
}

module.exports = { extractJson, validateReport, clampScore }
