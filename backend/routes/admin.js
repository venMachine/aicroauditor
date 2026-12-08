// Админка: только для почт из ADMIN_EMAILS (middleware/requireAdmin). Пароли, хеши, IP и токены не отдаются:
// поля пользователя выбираются явным списком.
const express = require('express')
const mongoose = require('mongoose')
const requireAdmin = require('../middleware/requireAdmin')
const User = require('../models/User')
const PromoCode = require('../models/PromoCode')
const EmailCampaign = require('../models/EmailCampaign')
const EmailLog = require('../models/EmailLog')
const { escapeRegExp } = require('../utils/email')
const { renderEmail, looksLikeMarketing } = require('../services/mailer')
const mailQueue = require('../services/mailQueue')
const { parsePromoInput, promoStats, PromoError } = require('../services/promo')
const logger = require('../utils/logger')

const router = express.Router()
router.use(requireAdmin)

const USER_FIELDS = 'email name googleId createdAt credits freeCreditsLeft marketingConsent unsubscribedAt'
const PAGE_SIZE = 50

// Пользователи + число аудитов и успешных оплат одним проходом
async function loadUsers({ q, page, all = false }) {
  const filter = q ? { email: new RegExp(escapeRegExp(q.trim().slice(0, 100)), 'i') } : {}
  let query = User.find(filter).select(USER_FIELDS).sort({ createdAt: -1 })
  if (!all) query = query.skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE)
  const [users, total] = await Promise.all([query.lean(), User.countDocuments(filter)])
  const ids = users.map(u => u._id)
  const [audits, payments] = await Promise.all([
    mongoose.model('Audit').aggregate([{ $match: { userId: { $in: ids } } }, { $group: { _id: '$userId', n: { $sum: 1 } } }]),
    mongoose.model('Payment').aggregate([{ $match: { userId: { $in: ids }, status: 'succeeded' } }, { $group: { _id: '$userId', n: { $sum: 1 }, sum: { $sum: '$amount' } } }])
  ])
  const a = new Map(audits.map(x => [String(x._id), x.n]))
  const p = new Map(payments.map(x => [String(x._id), x]))
  const items = users.map(u => ({
    id: u._id,
    email: u.email,
    name: u.name || '',
    via: u.googleId ? 'google' : 'email',
    createdAt: u.createdAt,
    credits: u.credits,
    freeCreditsLeft: u.freeCreditsLeft || 0,
    audits: a.get(String(u._id)) || 0,
    paymentsCount: p.get(String(u._id))?.n || 0,
    paymentsSum: p.get(String(u._id))?.sum || 0,
    marketingConsent: !!u.marketingConsent && !u.unsubscribedAt,
    unsubscribed: !!u.unsubscribedAt
  }))
  return { items, total }
}

const pageParam = v => Math.max(1, Math.min(10000, parseInt(v, 10) || 1))

router.get('/users', async (req, res, next) => {
  try {
    const page = pageParam(req.query.page)
    const { items, total } = await loadUsers({ q: typeof req.query.q === 'string' ? req.query.q : '', page })
    res.json({ items, total, page, pageSize: PAGE_SIZE })
  } catch (err) { next(err) }
})

// CSV для Excel: UTF-8 с BOM, разделитель «;». Защита от формул в ячейках (=, +, -, @ в начале).
const csvCell = v => {
  let s = v == null ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

router.get('/users.csv', async (req, res, next) => {
  try {
    const { items } = await loadUsers({ q: typeof req.query.q === 'string' ? req.query.q : '', all: true })
    const head = ['id', 'email', 'name', 'via', 'registered', 'credits', 'free_credits', 'audits', 'payments', 'payments_sum_rub', 'marketing_consent', 'unsubscribed']
    const rows = items.map(u => [u.id, u.email, u.name, u.via, u.createdAt ? new Date(u.createdAt).toISOString() : '', u.credits, u.freeCreditsLeft, u.audits, u.paymentsCount, u.paymentsSum, u.marketingConsent ? 1 : 0, u.unsubscribed ? 1 : 0])
    const csv = '﻿' + [head, ...rows].map(r => r.map(csvCell).join(';')).join('\r\n')
    res.set('Content-Type', 'text/csv; charset=utf-8')
    res.set('Content-Disposition', `attachment; filename="users-${new Date().toISOString().slice(0, 10)}.csv"`)
    res.set('Cache-Control', 'no-store')
    res.send(csv)
  } catch (err) { next(err) }
})

// ===== Рассылка =====
function readMail(body) {
  const subject = typeof body?.subject === 'string' ? body.subject.trim() : ''
  const text = typeof body?.body === 'string' ? body.body.trim() : ''
  const kind = body?.kind === 'service' ? 'service' : body?.kind === 'marketing' ? 'marketing' : null
  if (!subject || subject.length > 200 || !text || text.length > 20000 || !kind) return { error: 'mail_bad_input' }
  // Служебное письмо уходит и тем, кто отписался, поэтому продавать в нём нельзя
  if (kind === 'service' && (looksLikeMarketing(subject) || looksLikeMarketing(text))) return { error: 'service_has_marketing' }
  return { subject, body: text, kind }
}

router.post('/mail/preview', (req, res) => {
  const m = readMail(req.body)
  if (m.error) return res.status(400).json({ error: m.error, code: m.error })
  const { html, text } = renderEmail({ ...m, userId: null })
  res.json({ html, text })
})

router.post('/mail/test', async (req, res) => {
  const m = readMail(req.body)
  if (m.error) return res.status(400).json({ error: m.error, code: m.error })
  try {
    await mailQueue.sendTest({ to: req.adminEmail, ...m, userId: req.userId })
    res.json({ ok: true, to: req.adminEmail })
  } catch (err) {
    logger.error('Тестовое письмо:', err.message)
    const code = err.code === 'smtp_not_configured' || err.code === 'mail_limit' ? err.code : 'mail_send_failed'
    res.status(502).json({ error: code, code })
  }
})

router.post('/mail/campaigns', async (req, res, next) => {
  const m = readMail(req.body)
  if (m.error) return res.status(400).json({ error: m.error, code: m.error })
  const audience = req.body?.audience === 'selected' ? 'selected' : req.body?.audience === 'all' ? 'all' : null
  const userIds = Array.isArray(req.body?.userIds) ? req.body.userIds.filter(id => mongoose.isValidObjectId(id)).slice(0, 5000) : []
  if (!audience || (audience === 'selected' && !userIds.length)) return res.status(400).json({ error: 'mail_bad_audience', code: 'mail_bad_audience' })
  try {
    const c = await mailQueue.createCampaign({ ...m, audience, userIds, createdBy: req.adminEmail })
    res.status(201).json({ id: c._id, total: c.total, skipped: c.skipped, status: c.status })
  } catch (err) { next(err) }
})

router.get('/mail/campaigns', async (req, res, next) => {
  try {
    const list = await EmailCampaign.find().sort({ createdAt: -1 }).limit(100).lean()
    const stats = await EmailLog.aggregate([
      { $match: { campaignId: { $in: list.map(c => c._id) } } },
      { $group: { _id: { c: '$campaignId', s: '$status' }, n: { $sum: 1 } } }
    ])
    const by = {}
    for (const s of stats) (by[String(s._id.c)] ||= {})[s._id.s] = s.n
    res.json({
      quota: { sentLast24h: await mailQueue.sentLast24h(), limit: mailQueue.dailyLimit() },
      items: list.map(c => {
        const s = by[String(c._id)] || {}
        return {
          id: c._id, subject: c.subject, kind: c.kind, audience: c.audience, status: c.status, createdAt: c.createdAt, finishedAt: c.finishedAt,
          total: c.total, skippedAtStart: c.skipped, sent: s.sent || 0, failed: s.failed || 0, queued: (s.queued || 0) + (s.sending || 0),
          skipped: s.skipped || 0, canceled: s.canceled || 0
        }
      })
    })
  } catch (err) { next(err) }
})

router.get('/mail/campaigns/:id/log', async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'not_found', code: 'not_found' })
  try {
    const logs = await EmailLog.find({ campaignId: req.params.id }).sort({ createdAt: 1 }).limit(5000).select('email status error sentAt createdAt').lean()
    res.json(logs.map(l => ({ email: l.email, status: l.status, error: l.error, sentAt: l.sentAt })))
  } catch (err) { next(err) }
})

router.post('/mail/campaigns/:id/cancel', async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: 'not_found', code: 'not_found' })
  try {
    const c = await mailQueue.cancelCampaign(req.params.id)
    if (!c) return res.status(409).json({ error: 'not_sending', code: 'not_sending' })
    res.json({ ok: true })
  } catch (err) { next(err) }
})

// ===== Промокоды =====
router.get('/promos', async (req, res, next) => {
  try { res.json(await promoStats()) } catch (err) { next(err) }
})

router.post('/promos', async (req, res, next) => {
  try {
    const data = parsePromoInput(req.body)
    const promo = await PromoCode.create({ ...data, createdBy: req.adminEmail })
    res.status(201).json({ id: promo._id, code: promo.code })
  } catch (err) {
    if (err instanceof PromoError) return res.status(400).json({ error: err.code, code: err.code })
    if (err.code === 11000) return res.status(400).json({ error: 'promo_exists', code: 'promo_exists' })
    next(err)
  }
})

router.patch('/promos/:id', async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id) || typeof req.body?.active !== 'boolean') return res.status(400).json({ error: 'promo_bad_input', code: 'promo_bad_input' })
  try {
    const p = await PromoCode.findByIdAndUpdate(req.params.id, { $set: { active: req.body.active } }, { new: true }).lean()
    if (!p) return res.status(404).json({ error: 'not_found', code: 'not_found' })
    res.json({ id: p._id, active: p.active })
  } catch (err) { next(err) }
})

module.exports = router
