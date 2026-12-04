const mongoose = require('mongoose')

// Заблокированные в боте обратной связи (команда /block). Только id пользователя Telegram.
const FeedbackBlockSchema = new mongoose.Schema({
  tgUserId: { type: Number, required: true, unique: true },
  createdAt: { type: Date, default: Date.now }
})

module.exports = mongoose.model('FeedbackBlock', FeedbackBlockSchema)
