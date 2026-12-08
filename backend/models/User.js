const mongoose = require('mongoose')

const UserSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  // Для пользователей Google пароль не задан (вход только через Google)
  password: { type: String, default: null },
  credits: { type: Number, default: 0, min: 0 },
  // Сколько из credits — бесплатные (за регистрацию). Они тратятся первыми и идут через AUDIT_MODEL_FREE.
  freeCreditsLeft: { type: Number, default: 0, min: 0 },
  googleId: { type: String, sparse: true },
  name: { type: String, default: '' },
  avatar: { type: String, default: '' },
  registrationIp: { type: String, default: null, select: false },
  // Согласие на рекламные письма: по умолчанию выключено, включается галочкой при регистрации или в кабинете.
  // Служебные письма (о работе сайта и аудитах) приходят и без него.
  marketingConsent: { type: Boolean, default: false },
  marketingConsentAt: { type: Date, default: null },
  // Нажал «Отписаться» в письме: рекламные письма больше не приходят, пока сам не включит согласие снова
  unsubscribedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
})

UserSchema.index({ registrationIp: 1, createdAt: -1 })

module.exports = mongoose.model('User', UserSchema)
