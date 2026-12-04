const mongoose = require('mongoose')

const AuditSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  url: { type: String, required: true },

  // processing — идёт анализ, done — готово, failed — ошибка (кредит возвращён).
  // У старых записей поля нет — по умолчанию считаются готовыми.
  status: { type: String, enum: ['processing', 'done', 'failed'], default: 'done' },
  errorCode: { type: String, default: null },
  // Флаг возврата: ставится в той же транзакции, что и возврат кредита, и проверяется в условии —
  // поэтому кредит возвращается ровно один раз, сколько бы раз ни вызвали возврат.
  creditRefunded: { type: Boolean, default: false },
  // Метка «жив»: обновляется каждые 30 с, пока аудит выполняется. По старой метке видно, что процесс умер.
  heartbeatAt: { type: Date, default: null },
  // Сколько раз аудит подхватывали после перезапуска сервера (защита от бесконечного цикла)
  resumes: { type: Number, default: 0 },
  // Аудит запущен кнопкой «Повторить» из этого (failed) аудита
  retryOf: { type: mongoose.Schema.Types.ObjectId, default: null },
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
    // откуда ttfb: field — реальные пользователи (CrUX, с сетью), lab — Lighthouse server-response-time (без сети)
    ttfbSource: { type: String, enum: ['field', 'lab', null], default: null },
    inp: { type: String, default: null },
    fcp: { type: String, default: null }
  },

  // PageSpeed для телефона (уходит в промпт; в отчёте пока показывается десктоп из metrics)
  metricsMobile: { type: mongoose.Schema.Types.Mixed, default: null },

  fullReport: { type: mongoose.Schema.Types.Mixed, default: {} },

  createdAt: { type: Date, default: Date.now }
})

AuditSchema.index({ userId: 1, createdAt: -1 })
AuditSchema.index({ status: 1, createdAt: 1 })
AuditSchema.index({ shareToken: 1 }, { unique: true, sparse: true })

module.exports = mongoose.model('Audit', AuditSchema)
