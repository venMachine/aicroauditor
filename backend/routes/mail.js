// Публичная отписка по ссылке из письма (без входа). Токен подписан JWT_SECRET (services/mailer.js).
// POST с ?t= в адресе — «отписка в один клик» из заголовка List-Unsubscribe-Post (Gmail, Яндекс);
// POST с { t } в теле — кнопка на странице /unsubscribe. GET ничего не меняет: ссылки открывают сканеры почты.
const express = require('express')
const User = require('../models/User')
const { verifyUnsubscribeToken } = require('../services/mailer')

const router = express.Router()

router.post('/unsubscribe', async (req, res, next) => {
  const token = req.query.t || req.body?.t
  const userId = verifyUnsubscribeToken(typeof token === 'string' ? token : '')
  if (!userId) return res.status(400).json({ error: 'bad_token', code: 'bad_token' })
  try {
    await User.updateOne({ _id: userId }, { $set: { marketingConsent: false, unsubscribedAt: new Date() } })
    res.json({ ok: true })
  } catch (err) { next(err) }
})

module.exports = router
