// Логика бота обратной связи. Не зависит от библиотеки Telegram: на вход сообщение (объект Message
// из Bot API) и api с методами sendMessage(chatId, text, other) и copyMessage(toChatId, fromChatId, messageId, other).
// Клиент пишет боту → копия уходит Илье (FEEDBACK_ADMIN_CHAT_ID). Илья отвечает через «Ответить» → копия уходит клиенту.
const FeedbackLink = require('../models/FeedbackLink')
const FeedbackBlock = require('../models/FeedbackBlock')
const texts = require('./texts')
const defaultLog = require('../utils/logger')

const HOUR = 60 * 60 * 1000
const ACK_EVERY_MS = 30 * 60 * 1000 // «Сообщение получили» — не чаще раза в 30 минут на человека

function createFeedbackHandler({ api, adminChatId, limitPerHour = 20, now = () => Date.now(), log = defaultLog }) {
  const hits = new Map() // id клиента → время его сообщений за последний час
  const lastAck = new Map()
  const warned = new Map()

  const command = text => (typeof text === 'string' && text.startsWith('/') ? text.split(/[\s@]/)[0].toLowerCase() : null)
  const replyTo = msg => ({ reply_parameters: { message_id: msg.message_id, allow_sending_without_reply: true } })

  function overLimit(userId) {
    const t = now()
    if (hits.size > 10000) for (const [k, v] of hits) if (!v.length || t - v[v.length - 1] > HOUR) hits.delete(k)
    const list = (hits.get(userId) || []).filter(x => t - x < HOUR)
    if (list.length >= limitPerHour) { hits.set(userId, list); return true }
    list.push(t)
    hits.set(userId, list)
    return false
  }

  async function fromClient(msg, cmd) {
    const userId = msg.from?.id
    if (!userId) return
    const t = texts.client[texts.clientLang(msg.from.language_code)]
    if (await FeedbackBlock.exists({ tgUserId: userId })) return
    if (cmd === '/start') return api.sendMessage(msg.chat.id, t.start)

    if (overLimit(userId)) {
      // Предупреждаем один раз за час, дальше молчим
      if (!warned.get(userId) || now() - warned.get(userId) > HOUR) {
        warned.set(userId, now())
        await api.sendMessage(msg.chat.id, t.tooMany)
      }
      return
    }

    const from = msg.from
    const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || 'без имени'
    const header = await api.sendMessage(adminChatId, texts.admin.header({ name, username: from.username, id: userId }))
    const copy = await api.copyMessage(adminChatId, msg.chat.id, msg.message_id)
    await FeedbackLink.insertMany([
      { adminChatId, adminMessageId: header.message_id, userChatId: msg.chat.id },
      { adminChatId, adminMessageId: copy.message_id, userChatId: msg.chat.id }
    ])

    if (!lastAck.get(userId) || now() - lastAck.get(userId) > ACK_EVERY_MS) {
      lastAck.set(userId, now())
      await api.sendMessage(msg.chat.id, t.ack)
    }
  }

  async function fromAdmin(msg, cmd) {
    const a = texts.admin
    const reply = msg.reply_to_message
    if (cmd && cmd !== '/block' && cmd !== '/unblock') return api.sendMessage(adminChatId, a.start)
    if (!reply) return api.sendMessage(adminChatId, a.replyHint, replyTo(msg))

    const link = await FeedbackLink.findOne({ adminChatId, adminMessageId: reply.message_id }).lean()
    if (!link) return api.sendMessage(adminChatId, a.notFound, replyTo(msg))

    // В личном чате id чата совпадает с id пользователя
    if (cmd === '/block') {
      await FeedbackBlock.updateOne({ tgUserId: link.userChatId }, { $setOnInsert: { createdAt: new Date(now()) } }, { upsert: true })
      return api.sendMessage(adminChatId, a.blocked, replyTo(msg))
    }
    if (cmd === '/unblock') {
      await FeedbackBlock.deleteOne({ tgUserId: link.userChatId })
      return api.sendMessage(adminChatId, a.unblocked, replyTo(msg))
    }

    try {
      await api.copyMessage(link.userChatId, adminChatId, msg.message_id)
    } catch (error) {
      log.warn('Бот обратной связи: ответ не доставлен:', error.description || error.message)
      return api.sendMessage(adminChatId, a.notDelivered, replyTo(msg))
    }
    return api.sendMessage(adminChatId, a.sent, replyTo(msg))
  }

  return async function handle(msg) {
    if (!msg || msg.chat?.type !== 'private') return
    const cmd = command(msg.text)
    // /id помогает узнать свой id для FEEDBACK_ADMIN_CHAT_ID; клиентам не отвечаем
    if (cmd === '/id' && (!adminChatId || msg.chat.id === adminChatId)) return api.sendMessage(msg.chat.id, `id этого чата: ${msg.chat.id}`)
    if (!adminChatId) return
    if (msg.chat.id === adminChatId) return fromAdmin(msg, cmd)
    return fromClient(msg, cmd)
  }
}

module.exports = { createFeedbackHandler }
