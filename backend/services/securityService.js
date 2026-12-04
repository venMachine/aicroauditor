// Пассивная проверка безопасности сайта: сертификат, заголовки, cookies, политика конфиденциальности.
// Активного тестирования (поиска XSS/SQL-инъекций) не проводит — это честно отражено в отчёте.
const tls = require('tls')
const { safeGet } = require('../utils/safeHttp')
const { assertPublicHost } = require('../utils/urlGuard')

const TEXT = {
  ru: {
    noHttps: 'Сайт не использует HTTPS',
    certValid: d => `Сертификат действителен, осталось ${d} дн.`,
    certExpiring: d => `Сертификат истекает через ${d} дн.`,
    certInvalid: r => `Сертификат не прошёл проверку (${r})`,
    certError: 'Не удалось проверить сертификат',
    hstsOn: 'HSTS включён',
    hstsOff: 'HSTS не настроен',
    inlineScripts: n => `Встроенных скриптов и обработчиков событий: ${n}. Это не уязвимость, но мешает включить строгую CSP`,
    inlineNone: 'Встроенные скрипты не обнаружены',
    sqlNotChecked: 'Не проверяется: для поиска SQL-инъекций нужен активный пентест с разрешения владельца',
    headerMissing: (h, d) => `Нет заголовка ${h} (${d})`,
    headersOk: 'Основные заголовки безопасности на месте',
    cookieSecure: 'Cookie без флага Secure',
    cookieHttpOnly: 'Cookie без флага HttpOnly',
    cookieSameSite: 'Cookie без флага SameSite',
    cookiesOk: 'Cookies настроены безопасно',
    noCookies: 'Сайт не устанавливает cookies при первом заходе',
    policyFound: u => `Политика конфиденциальности найдена: ${u}`,
    policyMissing: 'Политика конфиденциальности не найдена',
    fetchError: 'Не удалось загрузить страницу для проверки',
    statusGood: 'Хорошо', statusWarn: 'Требует улучшения', statusBad: 'Критично',
    issueSsl: 'HTTPS не настроен или сертификат невалиден',
    issueSslExpiring: 'Сертификат скоро истекает',
    issueHeaders: 'Отсутствуют важные заголовки безопасности',
    issuePolicy: 'Нет политики конфиденциальности (требование 152-ФЗ / GDPR)',
    recSsl: 'Установите действующий SSL-сертификат и перенаправляйте HTTP на HTTPS',
    recSslRenew: 'Продлите сертификат или настройте автопродление',
    recHeaders: 'Добавьте недостающие заголовки безопасности на веб-сервере',
    recCookies: 'Выставьте cookies флаги Secure, HttpOnly и SameSite',
    recPolicy: 'Опубликуйте политику конфиденциальности и дайте на неё ссылку в подвале сайта',
    recCsp: 'Вынесите встроенные скрипты в файлы, чтобы включить строгую Content-Security-Policy',
    headers: {
      'content-security-policy': 'защита от внедрения скриптов',
      'x-frame-options': 'защита от clickjacking',
      'x-content-type-options': 'защита от подмены MIME-типа',
      'referrer-policy': 'контроль передачи Referer',
      'strict-transport-security': 'принудительный HTTPS'
    }
  },
  en: {
    noHttps: 'The site does not use HTTPS',
    certValid: d => `Certificate is valid, ${d} days left`,
    certExpiring: d => `Certificate expires in ${d} days`,
    certInvalid: r => `Certificate failed validation (${r})`,
    certError: 'Could not check the certificate',
    hstsOn: 'HSTS is enabled',
    hstsOff: 'HSTS is not configured',
    inlineScripts: n => `Inline scripts and event handlers: ${n}. Not a vulnerability, but it prevents a strict CSP`,
    inlineNone: 'No inline scripts found',
    sqlNotChecked: 'Not checked: finding SQL injections requires an authorized active penetration test',
    headerMissing: (h, d) => `Missing ${h} header (${d})`,
    headersOk: 'Main security headers are present',
    cookieSecure: 'Cookie without Secure flag',
    cookieHttpOnly: 'Cookie without HttpOnly flag',
    cookieSameSite: 'Cookie without SameSite flag',
    cookiesOk: 'Cookies are configured securely',
    noCookies: 'The site sets no cookies on first visit',
    policyFound: u => `Privacy policy found: ${u}`,
    policyMissing: 'Privacy policy not found',
    fetchError: 'Could not load the page for checks',
    statusGood: 'Good', statusWarn: 'Needs improvement', statusBad: 'Critical',
    issueSsl: 'HTTPS is missing or the certificate is invalid',
    issueSslExpiring: 'Certificate expires soon',
    issueHeaders: 'Important security headers are missing',
    issuePolicy: 'No privacy policy (GDPR requirement)',
    recSsl: 'Install a valid SSL certificate and redirect HTTP to HTTPS',
    recSslRenew: 'Renew the certificate or set up auto-renewal',
    recHeaders: 'Add the missing security headers in the web server config',
    recCookies: 'Set Secure, HttpOnly and SameSite flags on cookies',
    recPolicy: 'Publish a privacy policy and link to it from the footer',
    recCsp: 'Move inline scripts to files to enable a strict Content-Security-Policy',
    headers: {
      'content-security-policy': 'script injection protection',
      'x-frame-options': 'clickjacking protection',
      'x-content-type-options': 'MIME sniffing protection',
      'referrer-policy': 'Referer control',
      'strict-transport-security': 'enforced HTTPS'
    }
  }
}

const level = score => (score >= 80 ? 'good' : score >= 50 ? 'warning' : 'critical')

function getCertificate(hostname, port = 443) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host: hostname, port, servername: hostname, rejectUnauthorized: false, timeout: 10000 }, () => {
      const cert = socket.getPeerCertificate()
      const result = { cert, authorized: socket.authorized, authorizationError: socket.authorizationError }
      socket.end()
      resolve(result)
    })
    socket.on('timeout', () => { socket.destroy(); reject(new Error('timeout')) })
    socket.on('error', reject)
  })
}

async function checkSSL(url, t) {
  const parsed = new URL(url)
  const result = { hasSSL: parsed.protocol === 'https:', isValid: false, expiresIn: null, issuer: null, validTo: null, score: 0, details: [] }
  if (!result.hasSSL) {
    result.details.push(t.noHttps)
    return result
  }
  try {
    await assertPublicHost(parsed.hostname)
    const { cert, authorized, authorizationError } = await getCertificate(parsed.hostname, Number(parsed.port) || 443)
    if (!cert || !cert.valid_to) throw new Error('no cert')
    const daysLeft = Math.floor((new Date(cert.valid_to) - Date.now()) / 86400000)
    result.issuer = cert.issuer?.O || cert.issuer?.CN || null
    result.validTo = new Date(cert.valid_to).toISOString()
    result.expiresIn = daysLeft
    result.isValid = authorized && daysLeft > 0
    if (!result.isValid) {
      result.details.push(t.certInvalid(authorizationError || 'expired'))
      result.score = 30
    } else if (daysLeft < 30) {
      result.details.push(t.certExpiring(daysLeft))
      result.score = 70
    } else {
      result.details.push(t.certValid(daysLeft))
      result.score = 100
    }
  } catch {
    result.details.push(t.certError)
    result.score = 30
  }
  return result
}

function checkPage(response, url, t) {
  const html = typeof response.data === 'string' ? response.data : ''
  const headers = response.headers || {}
  const isHttps = new URL(response.finalUrl || url).protocol === 'https:'

  // Встроенные скрипты — информационно, в оценку не входят
  const inlineScripts = (html.match(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi) || []).length
  const inlineHandlers = (html.match(/\son[a-z]+\s*=\s*["']/gi) || []).length
  const inlineTotal = inlineScripts + inlineHandlers

  const wanted = Object.keys(t.headers).filter(h => h !== 'strict-transport-security' || isHttps)
  const csp = String(headers['content-security-policy'] || '')
  const missing = wanted.filter(h => {
    if (h === 'x-frame-options') return !headers[h] && !/frame-ancestors/i.test(csp)
    return !headers[h]
  })
  const headersScore = Math.max(0, 100 - missing.length * 20)

  const cookies = [].concat(headers['set-cookie'] || [])
  const cookieIssues = new Set()
  for (const c of cookies) {
    if (!/;\s*secure/i.test(c)) cookieIssues.add(t.cookieSecure)
    if (!/;\s*httponly/i.test(c)) cookieIssues.add(t.cookieHttpOnly)
    if (!/;\s*samesite/i.test(c)) cookieIssues.add(t.cookieSameSite)
  }
  const cookiesScore = Math.max(0, 100 - cookieIssues.size * 25)

  return {
    html,
    hsts: Boolean(headers['strict-transport-security']),
    vulnerabilities: {
      xss: {
        status: inlineTotal ? t.inlineScripts(inlineTotal) : t.inlineNone,
        level: inlineTotal ? 'info' : 'good',
        issues: []
      },
      sql: { status: t.sqlNotChecked, level: 'info', issues: [] },
      headers: {
        status: missing.length ? missing.map(h => t.headerMissing(h, t.headers[h])).join('; ') : t.headersOk,
        level: level(headersScore),
        issues: missing.map(h => t.headerMissing(h, t.headers[h])),
        // Полный список проверенных заголовков для отчёта (есть/нет)
        checked: wanted.map(h => ({ name: h, purpose: t.headers[h], present: !missing.includes(h) }))
      },
      cookies: {
        status: cookies.length ? (cookieIssues.size ? [...cookieIssues].join('; ') : t.cookiesOk) : t.noCookies,
        level: cookies.length ? level(cookiesScore) : 'good',
        issues: [...cookieIssues]
      },
      score: headersScore,
      details: []
    },
    inlineTotal,
    headersScore,
    cookiesScore,
    hasCookieIssues: cookieIssues.size > 0
  }
}

const POLICY_LINK_RE = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi
const POLICY_TEXT_RE = /(privacy|конфиденциальн|персональн\w* данн|политик\w* обработки|datenschutz)/i

async function checkPrivacyPolicy(url, html, t) {
  const result = { hasPolicy: false, url: null, score: 0, details: [] }
  // 1) Ссылка на главной странице
  for (const m of html.matchAll(POLICY_LINK_RE)) {
    const [, href, text] = m
    if (POLICY_TEXT_RE.test(href) || POLICY_TEXT_RE.test(text.replace(/<[^>]+>/g, ''))) {
      try {
        result.url = new URL(href, url).toString()
        result.hasPolicy = true
        break
      } catch { /* битая ссылка — ищем дальше */ }
    }
  }
  // 2) Типовые адреса
  if (!result.hasPolicy) {
    const origin = new URL(url).origin
    const paths = ['/privacy', '/privacy-policy', '/policy', '/privacy.html', '/politika-konfidencialnosti', '/legal/privacy']
    const checks = await Promise.allSettled(paths.map(p => safeGet(origin + p, { timeout: 5000, maxRedirects: 2 })))
    const found = checks.findIndex(c => c.status === 'fulfilled' && c.value.status === 200 && POLICY_TEXT_RE.test(String(c.value.data).slice(0, 200000)))
    if (found !== -1) {
      result.hasPolicy = true
      result.url = origin + paths[found]
    }
  }
  result.score = result.hasPolicy ? 100 : 0
  result.details.push(result.hasPolicy ? t.policyFound(result.url) : t.policyMissing)
  return result
}

async function runSecurityAudit(url, language = 'ru') {
  const t = TEXT[language] || TEXT.ru

  const [ssl, pageResult] = await Promise.all([
    checkSSL(url, t),
    safeGet(url).then(r => ({ ok: true, r }), e => ({ ok: false, e }))
  ])

  if (!pageResult.ok) {
    const s = Math.round(ssl.score * 0.35)
    return {
      ssl,
      vulnerabilities: null,
      privacyPolicy: null,
      summary: { overallScore: s, level: level(s), status: t.fetchError, criticalIssues: [t.fetchError], recommendations: [] }
    }
  }

  const page = checkPage(pageResult.r, url, t)
  if (ssl.hasSSL && ssl.score === 100) ssl.details.push(page.hsts ? t.hstsOn : t.hstsOff)
  const privacyPolicy = await checkPrivacyPolicy(pageResult.r.finalUrl || url, page.html, t)

  const overall = Math.round(ssl.score * 0.35 + page.headersScore * 0.35 + page.cookiesScore * 0.1 + privacyPolicy.score * 0.2)
  const lvl = level(overall)

  const criticalIssues = []
  const recommendations = []
  if (ssl.score < 70) { criticalIssues.push(t.issueSsl); recommendations.push(t.recSsl) }
  else if (ssl.score < 100) { criticalIssues.push(t.issueSslExpiring); recommendations.push(t.recSslRenew) }
  if (page.headersScore < 60) criticalIssues.push(t.issueHeaders)
  if (page.headersScore < 100) recommendations.push(t.recHeaders)
  if (page.hasCookieIssues) recommendations.push(t.recCookies)
  if (!privacyPolicy.hasPolicy) { criticalIssues.push(t.issuePolicy); recommendations.push(t.recPolicy) }
  if (page.inlineTotal > 0) recommendations.push(t.recCsp)

  return {
    ssl,
    vulnerabilities: page.vulnerabilities,
    privacyPolicy,
    summary: {
      overallScore: overall,
      level: lvl,
      status: lvl === 'good' ? t.statusGood : lvl === 'warning' ? t.statusWarn : t.statusBad,
      criticalIssues,
      recommendations
    }
  }
}

module.exports = { runSecurityAudit, checkPage, level }
