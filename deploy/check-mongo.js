// Проверка перед выкладкой: прод-MongoDB поддерживает транзакции (нужны для списания и возврата кредитов).
// Только чтение: hello и транзакция с одним findOne. Строку подключения не печатает.
// Запуск из корня репозитория: node deploy/check-mongo.js
const path = require('path')
const backend = path.join(__dirname, '..', 'backend')
require(path.join(backend, 'node_modules', 'dotenv')).config({ path: path.join(backend, '.env') })
const mongoose = require(path.join(backend, 'node_modules', 'mongoose'))

;(async () => {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI не задана в backend/.env')
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 })
  const db = mongoose.connection.db
  const hello = await db.admin().command({ hello: 1 })
  const kind = hello.setName ? `набор реплик «${hello.setName}»` : hello.msg === 'isdbgrid' ? 'шардированный кластер' : 'одиночный сервер'
  const build = await db.admin().command({ buildInfo: 1 })
  console.log(`MongoDB ${build.version}, ${kind}`)
  if (!hello.setName && hello.msg !== 'isdbgrid') throw new Error('одиночный сервер не поддерживает транзакции')

  const session = await mongoose.startSession()
  try {
    await session.withTransaction(async () => {
      await db.collection('users').findOne({}, { session, projection: { _id: 1 } })
    })
  } finally {
    await session.endSession()
  }
  console.log('Транзакции: OK')
  await mongoose.disconnect()
})().catch(async e => {
  console.error('Транзакции: НЕ поддерживаются или нет доступа —', e.message)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
