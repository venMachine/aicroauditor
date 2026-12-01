// Старый адрес уведомлений. Раньше он просто отвечал 200 и ничего не начислял;
// теперь ведёт в тот же обработчик, что и /api/payment/webhook/yookassa.
const express = require('express')
const { yookassaWebhook } = require('./payment')

const router = express.Router()

router.post('/yookassa', yookassaWebhook)

module.exports = router
