// Списание кредита и возврат. Обе операции — транзакции MongoDB (на Atlas это набор реплик):
// кредит и аудит меняются вместе или не меняются вовсе.
const mongoose = require('mongoose')
const Audit = require('../models/Audit')
const User = require('../models/User')

async function inTransaction(fn) {
  const session = await mongoose.startSession()
  try {
    let result
    // withTransaction сам повторяет функцию при конфликте записи (например, два запуска одновременно)
    await session.withTransaction(async () => { result = await fn(session) })
    return result
  } finally {
    await session.endSession()
  }
}

// Списывает кредит и создаёт аудит со статусом processing. Сначала тратится бесплатный кредит.
// Возвращает { audit, user, tier } или null, если кредитов нет.
function startAudit({ userId, url, language, retryOf = null }) {
  return inTransaction(async session => {
    let tier = 'free'
    let user = await User.findOneAndUpdate(
      { _id: userId, credits: { $gte: 1 }, freeCreditsLeft: { $gte: 1 } },
      { $inc: { credits: -1, freeCreditsLeft: -1 } },
      { new: true, session }
    )
    if (!user) {
      tier = 'paid'
      user = await User.findOneAndUpdate({ _id: userId, credits: { $gte: 1 } }, { $inc: { credits: -1 } }, { new: true, session })
    }
    if (!user) return null
    const [audit] = await Audit.create([{
      userId: user._id, url, language, originalLanguage: language, status: 'processing', tier, retryOf, heartbeatAt: new Date()
    }], { session })
    return { audit, user, tier }
  })
}

// Переводит аудит в failed и возвращает кредит в тот же «карман» (бесплатный — бесплатным).
// Идемпотентно: условие creditRefunded: false + отметка в той же транзакции. Возвращает аудит или null.
function failAndRefund(auditId, errorCode, extra = {}) {
  return inTransaction(async session => {
    const audit = await Audit.findOneAndUpdate(
      { _id: auditId, status: 'processing', creditRefunded: false },
      { $set: { status: 'failed', errorCode, creditRefunded: true, finishedAt: new Date(), ...extra } },
      { new: true, session }
    )
    if (!audit) return null
    const inc = audit.tier === 'free' ? { credits: 1, freeCreditsLeft: 1 } : { credits: 1 }
    await User.updateOne({ _id: audit.userId }, { $inc: inc }, { session })
    return audit
  })
}

module.exports = { startAudit, failAndRefund, inTransaction }
