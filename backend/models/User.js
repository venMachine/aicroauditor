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
  createdAt: { type: Date, default: Date.now }
})

UserSchema.index({ registrationIp: 1, createdAt: -1 })

module.exports = mongoose.model('User', UserSchema)
