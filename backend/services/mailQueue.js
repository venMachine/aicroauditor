// Очередь рассылки: письма лежат в EmailLog (status: queued) и уходят по одному с паузой.
// Лимит — не больше MAIL_DAILY_LIMIT (300) отправленных писем за последние 24 часа, считается по журналу.
// Очередь живёт в базе: после перезапуска сервера отправка продолжается (бэкенд работает в одном экземпляре).
const User = require('../models/User')
const EmailCampaign = require('../models/EmailCampaign')
const EmailLog = require('../models/EmailLog')
const mailer = require('./mailer')
const logger = require('../utils/logger')
const { intEnv } = require('../config/env')

const dailyLimit = () => intEnv('MAIL_DAILY_LIMIT', 300)
const delayMs = () => intEnv('MAIL_DELAY_MS', 20000)
const DAY = 24 * 60 * 60 * 1000

// Кто может получить письмо такого вида. Проверяется и при создании рассылки, и перед каждой отправкой.
const canReceive = (user, kind) => !!user && (kind === 'service' || (user.marketingConsent === true && !user.unsubscribedAt))

async function sentLast24h(now = Date.now()) {
  return EmailLog.countDocuments({ status: 'sent', sentAt: { $gte: new Date(now - DAY) } })
}

// Когда освободится место в суточном лимите (по самому старому письму из последних суток)
async function nextSlotAt(now = Date.now()) {
  const limit = dailyLimit()
  const recent = await EmailLog.find({ status: 'sent', sentAt: { $gte: new Date(now - DAY) } }).sort({ sentAt: 1 }).select('sentAt').limit(1).lean()
  if (!recent.length || (await sentLast24h(now)) < limit) return now
  return recent[0].sentAt.getTime() + DAY + 1000
}

// Создать рассылку и поставить письма в очередь. userIds — для audience: 'selected'.
async function createCampaign({ subject, body, kind, audience, userIds = [], createdBy = '' }) {
  const filter = audience === 'selected' ? { _id: { $in: userIds } } : {}
  const users = await User.find(filter).select('email marketingConsent unsubscribedAt').lean()
  const eligible = users.filter(u => canReceive(u, kind))
  const campaign = await EmailCampaign.create({
    subject, body, kind, audience, createdBy,
    total: eligible.length,
    skipped: users.length - eligible.length,
    status: eligible.length ? 'sending' : 'done',
    finishedAt: eligible.length ? null : new Date()
  })
  if (eligible.length) {
    await EmailLog.insertMany(eligible.map(u => ({ campaignId: campaign._id, userId: u._id, email: u.email, status: 'queued' })), { ordered: false })
  }
  kick()
  return campaign
}

// Отправить одно следующее письмо. Возвращает 'sent' | 'failed' | 'skipped' | 'idle' | 'limit'.
async function processNext({ now = Date.now() } = {}) {
  if ((await sentLast24h(now)) >= dailyLimit()) return 'limit'
  const active = await EmailCampaign.find({ status: 'sending' }).select('_id').lean()
  if (!active.length) return 'idle'
  // Забираем письмо атомарно, чтобы его не отправили дважды
  const log = await EmailLog.findOneAndUpdate(
    { campaignId: { $in: active.map(c => c._id) }, status: 'queued' },
    { $set: { status: 'sending' } },
    { sort: { createdAt: 1 }, new: true }
  ).lean()
  if (!log) {
    await finishCampaigns()
    return 'idle'
  }
  const campaign = await EmailCampaign.findById(log.campaignId).lean()
  const user = await User.findById(log.userId).select('email marketingConsent unsubscribedAt').lean()
  if (!campaign || campaign.status !== 'sending') {
    await EmailLog.updateOne({ _id: log._id }, { $set: { status: 'canceled' } })
    return 'skipped'
  }
  // Согласие могли отозвать после постановки в очередь
  if (!canReceive(user, campaign.kind)) {
    await EmailLog.updateOne({ _id: log._id }, { $set: { status: 'skipped', error: user ? 'no_consent' : 'user_deleted' } })
    return 'skipped'
  }
  try {
    await mailer.sendEmail({ to: user.email, subject: campaign.subject, body: campaign.body, kind: campaign.kind, userId: user._id })
    await EmailLog.updateOne({ _id: log._id }, { $set: { status: 'sent', sentAt: new Date(), email: user.email } })
    return 'sent'
  } catch (err) {
    logger.error(`Рассылка ${campaign._id}: письмо не отправлено:`, err.message)
    await EmailLog.updateOne({ _id: log._id }, { $set: { status: 'failed', error: String(err.message).slice(0, 300) } })
    return 'failed'
  }
}

async function finishCampaigns() {
  const sending = await EmailCampaign.find({ status: 'sending' }).select('_id').lean()
  for (const c of sending) {
    const left = await EmailLog.countDocuments({ campaignId: c._id, status: { $in: ['queued', 'sending'] } })
    if (!left) await EmailCampaign.updateOne({ _id: c._id, status: 'sending' }, { $set: { status: 'done', finishedAt: new Date() } })
  }
}

async function cancelCampaign(id) {
  const c = await EmailCampaign.findOneAndUpdate({ _id: id, status: 'sending' }, { $set: { status: 'canceled', finishedAt: new Date() } }, { new: true })
  if (c) await EmailLog.updateMany({ campaignId: id, status: 'queued' }, { $set: { status: 'canceled' } })
  return c
}

// Тестовое письмо себе: сразу, вне очереди, но в журнал и в суточный лимит
async function sendTest({ to, subject, body, kind, userId }) {
  if ((await sentLast24h()) >= dailyLimit()) {
    const err = new Error('Суточный лимит писем исчерпан'); err.code = 'mail_limit'; throw err
  }
  await mailer.sendEmail({ to, subject: `[Тест] ${subject}`, body, kind, userId })
  await EmailLog.create({ email: to, userId, status: 'sent', sentAt: new Date(), test: true })
}

// ===== Фоновый цикл =====
let timer = null
let running = false
let started = false

function schedule(ms) {
  if (!started) return
  clearTimeout(timer)
  timer = setTimeout(loop, ms)
  timer.unref?.()
}

async function loop() {
  if (running) return
  running = true
  let next = 60 * 1000
  try {
    const r = await processNext()
    if (r === 'sent' || r === 'failed') next = delayMs()
    else if (r === 'skipped') next = 200
    else if (r === 'limit') next = Math.max(60 * 1000, (await nextSlotAt()) - Date.now())
  } catch (err) {
    logger.error('Очередь писем:', err.message)
  } finally {
    running = false
    schedule(next)
  }
}

// Один экземпляр бэкенда: письма в статусе sending при старте — оборванные перезапуском, возвращаем в очередь
async function start() {
  if (started) return
  started = true
  await EmailLog.updateMany({ status: 'sending' }, { $set: { status: 'queued' } }).catch(e => logger.error('Очередь писем:', e.message))
  schedule(5000)
}

function kick() { if (started && !running) schedule(1000) }

module.exports = { createCampaign, processNext, cancelCampaign, sendTest, sentLast24h, canReceive, start, dailyLimit }
