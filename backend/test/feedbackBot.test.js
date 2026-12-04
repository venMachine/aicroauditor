// Бот обратной связи: пересылка, ответ, лимит, блокировка, работа после перезапуска, удаление связок через 90 дней.
// API Telegram подменён, MongoDB в памяти.
const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server-core')
const FeedbackLink = require('../models/FeedbackLink')
const FeedbackBlock = require('../models/FeedbackBlock')
const { createFeedbackHandler } = require('../bot/feedback')
const texts = require('../bot/texts')

const ADMIN = 1000
const CLIENT = 2000
let server
let msgId = 1

test.before(async () => {
  server = await MongoMemoryServer.create()
  await mongoose.connect(server.getUri('feedback_test'))
  await Promise.all([FeedbackLink.init(), FeedbackBlock.init()])
})
test.after(async () => {
  await mongoose.disconnect()
  await server.stop()
})
test.beforeEach(async () => {
  await FeedbackLink.deleteMany({})
  await FeedbackBlock.deleteMany({})
})

function fakeApi({ failCopyTo } = {}) {
  const calls = []
  return {
    calls,
    sent: chatId => calls.filter(c => c.chatId === chatId),
    async sendMessage(chatId, text, other) { calls.push({ type: 'send', chatId, text, other }); return { message_id: msgId++ } },
    async copyMessage(chatId, fromChatId, messageId) {
      if (chatId === failCopyTo) { const e = new Error('Forbidden'); e.description = 'Forbidden: bot was blocked by the user'; throw e }
      calls.push({ type: 'copy', chatId, fromChatId, messageId })
      return { message_id: msgId++ }
    }
  }
}
const quiet = { info() {}, warn() {}, error() {} }
const clientMsg = (text, extra = {}) => ({ message_id: msgId++, chat: { id: CLIENT, type: 'private' }, from: { id: CLIENT, first_name: 'Анна', username: 'anna', language_code: 'ru' }, text, ...extra })
const adminMsg = (text, replyToId) => ({ message_id: msgId++, chat: { id: ADMIN, type: 'private' }, from: { id: ADMIN }, text, ...(replyToId ? { reply_to_message: { message_id: replyToId } } : {}) })

test('сообщение клиента уходит Илье с подписью, клиент получает подтверждение', async () => {
  const api = fakeApi()
  const handle = createFeedbackHandler({ api, adminChatId: ADMIN, log: quiet })
  const m = clientMsg('Не пришёл отчёт')
  await handle(m)

  const toAdmin = api.sent(ADMIN)
  assert.equal(toAdmin[0].type, 'send')
  assert.equal(toAdmin[0].text, 'От Анна (@anna), id 2000')
  assert.deepEqual({ type: toAdmin[1].type, from: toAdmin[1].fromChatId, id: toAdmin[1].messageId }, { type: 'copy', from: CLIENT, id: m.message_id })
  assert.equal(api.sent(CLIENT).at(-1).text, texts.client.ru.ack)
  assert.equal(await FeedbackLink.countDocuments({ userChatId: CLIENT }), 2)
})

test('ответ Ильи через «Ответить» уходит клиенту, в том числе после перезапуска бота', async () => {
  const api1 = fakeApi()
  await createFeedbackHandler({ api: api1, adminChatId: ADMIN, log: quiet })(clientMsg('Вопрос'))
  const copyId = (await FeedbackLink.find({}).sort({ adminMessageId: -1 }).lean())[0].adminMessageId

  // Новый обработчик = перезапуск процесса: связка берётся из базы
  const api2 = fakeApi()
  const reply = adminMsg('Ответ', copyId)
  await createFeedbackHandler({ api: api2, adminChatId: ADMIN, log: quiet })(reply)
  assert.deepEqual(api2.calls[0], { type: 'copy', chatId: CLIENT, fromChatId: ADMIN, messageId: reply.message_id })
  assert.equal(api2.calls[1].text, texts.admin.sent)
})

test('без «Ответить» — подсказка, неизвестное сообщение — «не знаю, кому отправить»', async () => {
  const api = fakeApi()
  const handle = createFeedbackHandler({ api, adminChatId: ADMIN, log: quiet })
  await handle(adminMsg('Просто текст'))
  await handle(adminMsg('Ответ', 999999))
  assert.deepEqual(api.calls.map(c => c.text), [texts.admin.replyHint, texts.admin.notFound])
  assert.ok(!api.calls.some(c => c.type === 'copy'))
})

test('клиент остановил бота — Илья видит «не доставлено»', async () => {
  const api = fakeApi({ failCopyTo: CLIENT })
  const handle = createFeedbackHandler({ api, adminChatId: ADMIN, log: quiet })
  await handle(clientMsg('Вопрос'))
  const link = await FeedbackLink.findOne({}).lean()
  await handle(adminMsg('Ответ', link.adminMessageId))
  assert.equal(api.calls.at(-1).text, texts.admin.notDelivered)
})

test('лимит: не больше 20 сообщений в час, предупреждение один раз, через час снова можно', async () => {
  let t = Date.parse('2026-12-04T10:00:00Z')
  const api = fakeApi()
  const handle = createFeedbackHandler({ api, adminChatId: ADMIN, now: () => t, log: quiet })
  for (let i = 0; i < 25; i++) await handle(clientMsg(`сообщение ${i}`))
  assert.equal(api.sent(ADMIN).filter(c => c.type === 'copy').length, 20)
  assert.equal(api.sent(CLIENT).filter(c => c.text === texts.client.ru.tooMany).length, 1)

  t += 61 * 60 * 1000
  await handle(clientMsg('через час'))
  assert.equal(api.sent(ADMIN).filter(c => c.type === 'copy').length, 21)
})

test('/block в ответ на сообщение блокирует отправителя, /unblock возвращает', async () => {
  const api = fakeApi()
  const handle = createFeedbackHandler({ api, adminChatId: ADMIN, log: quiet })
  await handle(clientMsg('спам'))
  const link = await FeedbackLink.findOne({}).lean()

  await handle(adminMsg('/block', link.adminMessageId))
  assert.equal(api.calls.at(-1).text, texts.admin.blocked)
  const before = api.calls.length
  await handle(clientMsg('ещё спам'))
  assert.equal(api.calls.length, before, 'от заблокированного ничего не пересылается и не отвечается')

  await handle(adminMsg('/unblock', link.adminMessageId))
  assert.equal(api.calls.at(-1).text, texts.admin.unblocked)
  await handle(clientMsg('снова пишу'))
  assert.ok(api.sent(ADMIN).some(c => c.type === 'copy' && c.fromChatId === CLIENT && c.messageId))
})

test('/start: клиенту приветствие на его языке, Илье — справка; группы игнорируются', async () => {
  const api = fakeApi()
  const handle = createFeedbackHandler({ api, adminChatId: ADMIN, log: quiet })
  await handle(clientMsg('/start'))
  await handle(clientMsg('/start', { from: { id: CLIENT, first_name: 'John', language_code: 'en' } }))
  await handle(adminMsg('/start'))
  await handle({ message_id: 1, chat: { id: -5, type: 'group' }, from: { id: 7 }, text: 'привет' })
  assert.deepEqual(api.calls.map(c => c.text), [texts.client.ru.start, texts.client.en.start, texts.admin.start])
  assert.equal(await FeedbackLink.countDocuments(), 0)
})

test('/id: отвечает, пока FEEDBACK_ADMIN_CHAT_ID не задан, и самому Илье; клиентам — нет', async () => {
  const api = fakeApi()
  await createFeedbackHandler({ api, adminChatId: null, log: quiet })(clientMsg('/id'))
  assert.equal(api.calls[0].text, `id этого чата: ${CLIENT}`)

  const api2 = fakeApi()
  await createFeedbackHandler({ api: api2, adminChatId: ADMIN, log: quiet })(clientMsg('/id'))
  assert.ok(!api2.calls.some(c => c.text?.startsWith('id этого чата')))
})

test('связки удаляются через 90 дней (TTL-индекс MongoDB)', async () => {
  const indexes = await FeedbackLink.collection.indexes()
  const ttl = indexes.find(i => i.key.createdAt === 1)
  assert.equal(ttl?.expireAfterSeconds, 90 * 24 * 60 * 60)
})
