// Бот обратной связи: отдельный процесс pm2 (aicro-feedback-bot), не зависит от бэкенда.
// Long polling: вебхук, nginx и открытые порты не нужны. Настройки в backend/.env:
//   FEEDBACK_BOT_ENABLED=true, FEEDBACK_BOT_TOKEN=<токен от @BotFather>, FEEDBACK_ADMIN_CHAT_ID=<id чата Ильи>
// Без токена процесс просто ждёт и не перезапускается по кругу. После правки .env: pm2 restart aicro-feedback-bot
const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '..', '.env') })
const mongoose = require('mongoose')
const { Bot, GrammyError, HttpError } = require('grammy')
const logger = require('../utils/logger')
const FeedbackLink = require('../models/FeedbackLink')
const FeedbackBlock = require('../models/FeedbackBlock')
const { createFeedbackHandler } = require('./feedback')

function idle(reason) {
  logger.info(`Бот обратной связи не запущен: ${reason}`)
  setInterval(() => {}, 24 * 60 * 60 * 1000)
}

async function main() {
  const token = (process.env.FEEDBACK_BOT_TOKEN || '').trim()
  if (process.env.FEEDBACK_BOT_ENABLED !== 'true') return idle('FEEDBACK_BOT_ENABLED не равно true')
  if (!token) return idle('нет FEEDBACK_BOT_TOKEN')
  const adminChatId = Number(process.env.FEEDBACK_ADMIN_CHAT_ID) || null
  if (!adminChatId) logger.warn('Нет FEEDBACK_ADMIN_CHAT_ID: бот отвечает только на /id, сообщения клиентов не пересылаются')

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 })
  await Promise.all([FeedbackLink.init(), FeedbackBlock.init()]) // индексы, в том числе удаление связок через 90 дней

  const bot = new Bot(token)
  const handle = createFeedbackHandler({ api: bot.api, adminChatId })
  bot.on('message', ctx => handle(ctx.message))
  bot.catch(({ error }) => {
    if (error instanceof GrammyError) logger.error('Бот обратной связи, ошибка Telegram:', error.description)
    else if (error instanceof HttpError) logger.error('Бот обратной связи, нет связи с Telegram:', error.message)
    else logger.error('Бот обратной связи:', error.message)
  })

  const stop = async () => {
    await bot.stop().catch(() => {})
    await mongoose.disconnect().catch(() => {})
    process.exit(0)
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)

  await bot.start({ allowed_updates: ['message'], onStart: me => logger.info(`Бот обратной связи @${me.username} запущен`) })
}

main().catch(error => {
  logger.error('Бот обратной связи остановлен:', error.message)
  process.exit(1)
})
