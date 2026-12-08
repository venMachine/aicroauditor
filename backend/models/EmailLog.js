const mongoose = require('mongoose')

// Журнал отправки: одна запись на письмо. По записям со статусом sent считается суточный лимит.
const EmailLogSchema = new mongoose.Schema({
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: 'EmailCampaign', default: null }, // null — тестовое письмо
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  email: { type: String, required: true },
  status: { type: String, enum: ['queued', 'sending', 'sent', 'failed', 'skipped', 'canceled'], default: 'queued' },
  error: { type: String, default: null },
  test: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  sentAt: { type: Date, default: null }
})

EmailLogSchema.index({ campaignId: 1, status: 1, createdAt: 1 })
EmailLogSchema.index({ status: 1, sentAt: -1 })
EmailLogSchema.index({ campaignId: 1, userId: 1 }, { unique: true, partialFilterExpression: { campaignId: { $type: 'objectId' }, userId: { $type: 'objectId' } } })

module.exports = mongoose.model('EmailLog', EmailLogSchema)
