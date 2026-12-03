const mongoose = require('mongoose')

const AuditSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  url: { type: String, required: true },

  // processing — идёт анализ, done — готово, failed — ошибка (кредит возвращён).
  // У старых записей поля нет — по умолчанию считаются готовыми.
  status: { type: String, enum: ['processing', 'done', 'failed'], default: 'done' },
  errorCode: { type: String, default: null },
  creditRefunded: { type: Boolean, default: false },
  // free — оплачен бесплатным кредитом, paid — платным (от этого зависят модель и куда возвращать кредит)
  tier: { type: String, enum: ['free', 'paid'], default: 'paid' },
  model: { type: String, default: null },
  // Каждый вызов ИИ: модель, токены, стоимость, время, успех
  aiAttempts: { type: [mongoose.Schema.Types.Mixed], default: [] },
  // Публичная ссылка «Поделиться»: случайный токен, задаётся владельцем, можно отозвать
  shareToken: { type: String, default: undefined },
  finishedAt: { type: Date, default: null },

  score: { type: Number, min: 0, max: 100, default: null },
  language: { type: String, enum: ['ru', 'en'], default: 'ru', required: true },
  originalLanguage: { type: String, enum: ['ru', 'en'], default: 'ru' },

  // Устаревший формат, оставлен для старых отчётов
  recommendations: [{
    category: String,
    priority: { type: String, enum: ['Critical', 'High', 'Medium', 'Low'] },
    description: String,
    suggestion: String
  }],

  // null — метрика недоступна (PageSpeed не ответил)
  metrics: {
    performance: { type: Number, default: null },
    accessibility: { type: Number, default: null },
    bestPractices: { type: Number, default: null },
    seo: { type: Number, default: null },
    lcp: { type: String, default: null },
    cls: { type: String, default: null },
    ttfb: { type: String, default: null },
    inp: { type: String, default: null },
    fcp: { type: String, default: null }
  },

  fullReport: { type: mongoose.Schema.Types.Mixed, default: {} },

  createdAt: { type: Date, default: Date.now }
})

AuditSchema.index({ userId: 1, createdAt: -1 })
AuditSchema.index({ status: 1, createdAt: 1 })
AuditSchema.index({ shareToken: 1 }, { unique: true, sparse: true })

module.exports = mongoose.model('Audit', AuditSchema)
