const mongoose = require('mongoose')

const PaymentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  provider: { type: String, default: 'yookassa' },
  externalId: { type: String, required: true, unique: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'RUB' },
  plan: { type: String, enum: ['single', 'monthly', 'pack15'], required: true },
  credits: { type: Number, required: true },
  status: { type: String, enum: ['pending', 'succeeded', 'canceled', 'failed'], default: 'pending' },
  creditedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
})

PaymentSchema.index({ userId: 1, createdAt: -1 })

module.exports = mongoose.model('Payment', PaymentSchema)
