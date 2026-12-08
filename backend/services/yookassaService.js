const axios = require('axios')
const crypto = require('crypto')

const BASE_URL = 'https://api.yookassa.ru/v3'

function authHeader() {
  const { YOKASSA_SHOP_ID, YOKASSA_SECRET_KEY } = process.env
  if (!YOKASSA_SHOP_ID || !YOKASSA_SECRET_KEY) throw new Error('ЮKassa не настроена (YOKASSA_SHOP_ID / YOKASSA_SECRET_KEY)')
  return 'Basic ' + Buffer.from(`${YOKASSA_SHOP_ID}:${YOKASSA_SECRET_KEY}`).toString('base64')
}

// Создаёт платёж. receiptEmail передаётся, только если включены чеки 54-ФЗ (YOOKASSA_SEND_RECEIPT=true).
// amount — целые рубли, посчитанные сервером (тариф или тариф со скидкой); то же значение уходит в чек.
async function createPayment({ amount, description, userId, plan, promo, receiptEmail }) {
  const body = {
    amount: { value: amount.toFixed(2), currency: 'RUB' },
    capture: true,
    confirmation: {
      type: 'redirect',
      return_url: `${process.env.FRONTEND_URL}/dashboard?payment=success`
    },
    description,
    metadata: { user_id: String(userId), plan, ...(promo ? { promo } : {}) }
  }

  if (process.env.YOOKASSA_SEND_RECEIPT === 'true' && receiptEmail) {
    body.receipt = {
      customer: { email: receiptEmail },
      items: [{
        description: description.slice(0, 128),
        quantity: '1.00',
        amount: { value: amount.toFixed(2), currency: 'RUB' },
        vat_code: Number(process.env.YOOKASSA_VAT_CODE || 1),
        payment_mode: 'full_payment',
        payment_subject: 'service'
      }]
    }
  }

  const response = await axios.post(`${BASE_URL}/payments`, body, {
    timeout: 15000,
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
      'Idempotence-Key': crypto.randomUUID()
    }
  })

  return {
    paymentId: response.data.id,
    paymentUrl: response.data.confirmation?.confirmation_url,
    status: response.data.status
  }
}

// Получает платёж напрямую из API ЮKassa — единственный надёжный источник статуса.
async function getPayment(paymentId) {
  const response = await axios.get(`${BASE_URL}/payments/${encodeURIComponent(paymentId)}`, {
    timeout: 15000,
    headers: { Authorization: authHeader() }
  })
  return response.data
}

module.exports = { createPayment, getPayment }
