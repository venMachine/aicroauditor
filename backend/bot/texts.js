// Тексты бота обратной связи. Клиенту — по языку его Telegram (ru, иначе en), Илье — по-русски.
// Тексты согласованы Ильёй 04.12.2026.
const client = {
  ru: {
    start: 'Здравствуйте! Это поддержка AI CRO Auditor. Напишите вопрос, можно приложить скриншот или файл. Ответим здесь же, обычно в течение 24 часов.',
    ack: 'Сообщение получили. Ответ придёт в этот чат.',
    tooMany: 'Сообщений слишком много. Напишите, пожалуйста, через час.'
  },
  en: {
    start: 'Hello! This is AI CRO Auditor support. Send your question, you can attach a screenshot or a file. We will reply here, usually within 24 hours.',
    ack: 'Message received. The reply will come to this chat.',
    tooMany: 'Too many messages. Please write again in an hour.'
  }
}

const admin = {
  header: ({ name, username, id }) => `От ${name}${username ? ` (@${username})` : ''}, id ${id}`,
  start: 'Это бот обратной связи AI CRO Auditor. Сообщения клиентов приходят сюда. Чтобы ответить, нажмите «Ответить» на сообщении клиента. /block и /unblock в ответ на сообщение — заблокировать или разблокировать отправителя.',
  replyHint: 'Чтобы ответить клиенту, нажмите «Ответить» на его сообщении.',
  notFound: 'Не знаю, кому отправить: сообщению больше 90 дней или это не сообщение клиента.',
  sent: 'Отправлено.',
  notDelivered: 'Не доставлено: клиент остановил бота или удалил чат.',
  blocked: 'Отправитель заблокирован, его сообщения больше не будут приходить.',
  unblocked: 'Отправитель разблокирован.'
}

const clientLang = languageCode => (String(languageCode || '').toLowerCase().startsWith('ru') ? 'ru' : 'en')

module.exports = { client, admin, clientLang }
