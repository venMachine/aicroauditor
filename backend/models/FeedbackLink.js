const mongoose = require('mongoose')

// Связка «сообщение у Ильи → чат клиента» для бота обратной связи.
// Храним только id (текст сообщений не храним). Через 90 дней MongoDB удаляет связку сама (TTL-индекс).
const LINK_TTL_DAYS = 90

const FeedbackLinkSchema = new mongoose.Schema({
  adminChatId: { type: Number, required: true },
  adminMessageId: { type: Number, required: true },
  userChatId: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now }
})

FeedbackLinkSchema.index({ adminChatId: 1, adminMessageId: 1 }, { unique: true })
FeedbackLinkSchema.index({ createdAt: 1 }, { expireAfterSeconds: LINK_TTL_DAYS * 24 * 60 * 60 })

module.exports = mongoose.model('FeedbackLink', FeedbackLinkSchema)
module.exports.LINK_TTL_DAYS = LINK_TTL_DAYS
