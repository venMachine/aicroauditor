// Список заголовков безопасности с отметкой есть/нет для PDF (та же логика — во frontend/src/utils/securityHeaders.js).
// Новые аудиты хранят полный список (vulnerabilities.headers.checked). У старых есть только перечень
// отсутствующих (issues: «Нет заголовка <имя> (...)»): остальные из проверенного набора считаем найденными.
const PURPOSE = {
  ru: {
    'strict-transport-security': 'принудительный HTTPS',
    'content-security-policy': 'защита от внедрения скриптов',
    'x-frame-options': 'защита от clickjacking',
    'x-content-type-options': 'защита от подмены MIME-типа',
    'referrer-policy': 'контроль передачи Referer'
  },
  en: {
    'strict-transport-security': 'enforced HTTPS',
    'content-security-policy': 'script injection protection',
    'x-frame-options': 'clickjacking protection',
    'x-content-type-options': 'MIME sniffing protection',
    'referrer-policy': 'Referer control'
  }
}
const ORDER = Object.keys(PURPOSE.ru)

function headerRows(security, url, lang = 'ru') {
  const h = security?.vulnerabilities?.headers
  if (!h) return []
  const purpose = PURPOSE[lang] || PURPOSE.ru
  if (Array.isArray(h.checked) && h.checked.length) {
    return [...h.checked]
      .sort((a, b) => ORDER.indexOf(a.name) - ORDER.indexOf(b.name))
      .map(x => ({ name: x.name, present: !!x.present, purpose: purpose[x.name] || x.purpose || '' }))
  }
  const issues = (h.issues || []).map(String)
  const https = /^https:/i.test(String(url || ''))
  return ORDER
    .filter(name => name !== 'strict-transport-security' || https)
    .map(name => ({ name, present: !issues.some(i => i.includes(name)), purpose: purpose[name] }))
}

module.exports = { headerRows }
