const mongoose = require('mongoose')

// Использование промокода: одна запись на успешный платёж (уникальный paymentId — повтор вебхука не задвоит)
const PromoRedemptionSchema = new mongoose.Schema({
  promoId: { type: mongoose.Schema.Types.ObjectId, ref: 'PromoCode', required: true },
  code: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  paymentId: { type: String, required: true, unique: true },
  amount: { type: Number, required: true },
  originalAmount: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now }
})

PromoRedemptionSchema.index({ promoId: 1, userId: 1 })

module.exports = mongoose.model('PromoRedemption', PromoRedemptionSchema)
