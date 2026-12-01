// Обработка уведомлений ЮKassa.
// Телу уведомления не доверяем: берём из него только id платежа и перепроверяем платёж через API.
// Кредиты начисляются ровно один раз (атомарная отметка creditedAt в записи Payment).
const { PLANS } = require('../config/plans')

async function processYookassaNotification(event, deps) {
  const { getPayment, Payment, User, logger = console } = deps
  const paymentId = event?.object?.id
  if (typeof paymentId !== 'string' || !/^[\w-]{10,64}$/.test(paymentId)) {
    return { ok: false, reason: 'bad_payload' }
  }

  const remote = await getPayment(paymentId)
  const userId = remote?.metadata?.user_id
  const planKey = remote?.metadata?.plan
  const plan = PLANS[planKey]
  if (!userId || !plan) {
    logger.warn(`ЮKassa: платёж ${paymentId} без корректных метаданных`)
    return { ok: true, ignored: 'no_metadata' }
  }

  const amount = Number(remote?.amount?.value)
  if (remote?.amount?.currency !== 'RUB' || Math.abs(amount - plan.amount) > 0.001) {
    logger.error(`ЮKassa: сумма платежа ${paymentId} (${remote?.amount?.value} ${remote?.amount?.currency}) не совпадает с тарифом ${planKey}`)
    return { ok: true, ignored: 'amount_mismatch' }
  }

  // Платежи, созданные до появления записей Payment, создаём задним числом
  await Payment.updateOne(
    { externalId: paymentId },
    { $setOnInsert: { userId, externalId: paymentId, amount: plan.amount, plan: planKey, credits: plan.credits, status: 'pending' } },
    { upsert: true }
  )

  if (remote.status === 'canceled') {
    await Payment.updateOne({ externalId: paymentId, creditedAt: null }, { $set: { status: 'canceled' } })
    return { ok: true, status: 'canceled' }
  }

  if (remote.status !== 'succeeded' || remote.paid !== true) {
    return { ok: true, status: remote.status }
  }

  const claimed = await Payment.findOneAndUpdate(
    { externalId: paymentId, creditedAt: null },
    { $set: { status: 'succeeded', creditedAt: new Date() } },
    { new: true }
  )
  if (!claimed) return { ok: true, status: 'already_credited' }

  const user = await User.findByIdAndUpdate(claimed.userId, { $inc: { credits: claimed.credits } }, { new: true })
  if (!user) {
    logger.error(`ЮKassa: пользователь ${claimed.userId} для платежа ${paymentId} не найден, кредиты не начислены`)
    return { ok: true, status: 'user_not_found' }
  }
  logger.info(`ЮKassa: платёж ${paymentId} — пользователю ${user._id} начислено ${claimed.credits} кред.`)
  return { ok: true, status: 'credited', credits: claimed.credits }
}

module.exports = { processYookassaNotification }
