const mongoose = require('mongoose')

// Рассылка из админки. kind: marketing — только с согласием; service — всем (строго служебное содержание).
const EmailCampaignSchema = new mongoose.Schema({
  subject: { type: String, required: true },
  body: { type: String, required: true },
  kind: { type: String, enum: ['marketing', 'service'], required: true },
  audience: { type: String, enum: ['all', 'selected'], required: true },
  status: { type: String, enum: ['sending', 'done', 'canceled'], default: 'sending' },
  total: { type: Number, default: 0 },
  skipped: { type: Number, default: 0 }, // не попали в очередь: нет согласия или отписались
  createdBy: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
  finishedAt: { type: Date, default: null }
})

module.exports = mongoose.model('EmailCampaign', EmailCampaignSchema)
