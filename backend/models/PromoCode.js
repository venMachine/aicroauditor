const mongoose = require('mongoose')

// Промокод на скидку при оплате. Использование засчитывается только после успешной оплаты (PromoRedemption).
const PromoCodeSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  percent: { type: Number, required: true, enum: [10, 20, 30] },
  startsAt: { type: Date, default: null },
  endsAt: { type: Date, default: null },
  maxUses: { type: Number, default: null, min: 1 }, // null — без ограничения
  maxUsesPerUser: { type: Number, default: 1, min: 1 },
  active: { type: Boolean, default: true },
  createdBy: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
})

module.exports = mongoose.model('PromoCode', PromoCodeSchema)
