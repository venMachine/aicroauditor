// Отправка писем через SMTP (сейчас ящик hello@recomma.ru в Яндекс 360: smtp.yandex.ru:465, SSL).
// Переход на сервис рассылок с SMTP-доступом — сменой SMTP_* и MAIL_FROM в .env, без правки кода.
const crypto = require('crypto')
const nodemailer = require('nodemailer')

let transport = null

function getTransport() {
  if (transport) return transport
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    const err = new Error('SMTP не настроен (SMTP_HOST, SMTP_USER, SMTP_PASS)')
    err.code = 'smtp_not_configured'
    throw err
  }
  const port = Number(SMTP_PORT || 465)
  transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: SMTP_SECURE ? SMTP_SECURE === 'true' : port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 20000,
    greetingTimeout: 20000,
    socketTimeout: 30000
  })
  return transport
}

// Для тестов: подменить транспорт (например, { sendMail: async () => ({}) })
function setTransport(t) { transport = t }

const mailFrom = () => process.env.MAIL_FROM || `AI CRO Auditor <${process.env.SMTP_USER || 'hello@recomma.ru'}>`
const siteUrl = () => (process.env.PUBLIC_URL || process.env.FRONTEND_URL || 'https://aicroauditor.com').replace(/\/$/, '')

// ===== Отписка: ссылка без входа. Токен = userId + HMAC, подделать без JWT_SECRET нельзя =====
const sign = userId => crypto.createHmac('sha256', process.env.JWT_SECRET).update(`unsubscribe:${userId}`).digest('base64url').slice(0, 32)

function unsubscribeToken(userId) {
  return `${userId}.${sign(String(userId))}`
}

function verifyUnsubscribeToken(token) {
  if (typeof token !== 'string' || token.length > 100) return null
  const [userId, sig] = token.split('.')
  if (!/^[a-f0-9]{24}$/.test(userId || '') || !sig) return null
  const expected = sign(userId)
  const a = Buffer.from(sig), b = Buffer.from(expected)
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? userId : null
}

const unsubscribeUrl = userId => `${siteUrl()}/unsubscribe?t=${encodeURIComponent(unsubscribeToken(userId))}`
const oneClickUrl = userId => `${siteUrl()}/api/mail/unsubscribe?t=${encodeURIComponent(unsubscribeToken(userId))}`

// ===== Служебное письмо не должно продавать: простая проверка на скидки, промокоды и призывы купить =====
// \b в JS не работает с кириллицей, поэтому границы слова заданы явно: (?<![а-яё]) и (?![а-яё])
const MARKETING_RE = /промокод|скидк|распродаж|(?<![а-яё])акци[яию](?![а-яё])|(?<![а-яё])купи(те)?(?![а-яё])|выгодн|promo ?code|discount|\bsale\b|\bbuy\b/i
const looksLikeMarketing = text => MARKETING_RE.test(text || '')

// ===== Шаблон: текст из админки → абзацы, ссылки кликабельные, внизу — отписка =====
const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const linkify = s => s.replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, url => `<a href="${url}" style="color:#2f2fe4">${url}</a>`)

function renderEmail({ subject, body, kind, userId }) {
  const unsub = userId ? unsubscribeUrl(userId) : `${siteUrl()}/unsubscribe`
  const footerText = kind === 'service'
    ? 'Это служебное письмо об аккаунте на aicroauditor.com.'
    : 'Вы получили письмо, потому что согласились на рассылку AI CRO Auditor.'
  const paragraphs = String(body).trim().split(/\n{2,}/).map(p => `<p style="margin:0 0 16px">${linkify(escapeHtml(p)).replace(/\n/g, '<br>')}</p>`).join('')
  const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>${escapeHtml(subject)}</title></head>` +
    `<body style="margin:0;padding:24px;background:#eef0fb;font-family:Arial,Helvetica,sans-serif;color:#0b0d1a">` +
    `<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;padding:32px;font-size:16px;line-height:1.6">` +
    `<p style="margin:0 0 24px;font-weight:bold;font-size:18px">AI CRO Auditor</p>${paragraphs}</div>` +
    `<p style="max-width:600px;margin:16px auto 0;font-size:13px;line-height:1.5;color:#5b6080">${footerText} ` +
    `Отписаться от рассылки: <a href="${unsub}" style="color:#5b6080">${unsub}</a><br>Вопросы: hello@recomma.ru</p></body></html>`
  const text = `${String(body).trim()}\n\n—\n${footerText}\nОтписаться: ${unsub}\nВопросы: hello@recomma.ru`
  return { html, text }
}

async function sendEmail({ to, subject, body, kind, userId }) {
  const { html, text } = renderEmail({ subject, body, kind, userId })
  const headers = userId
    ? { 'List-Unsubscribe': `<${oneClickUrl(userId)}>, <mailto:hello@recomma.ru?subject=unsubscribe>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
    : {}
  return getTransport().sendMail({ from: mailFrom(), to, subject, html, text, headers })
}

module.exports = { sendEmail, renderEmail, setTransport, unsubscribeToken, verifyUnsubscribeToken, looksLikeMarketing }
