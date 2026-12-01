// Минимальный логгер: время + уровень. Без внешних зависимостей.
function fmt(level, args) {
  return [`[${new Date().toISOString()}] ${level}`, ...args]
}

module.exports = {
  info: (...args) => console.log(...fmt('INFO ', args)),
  warn: (...args) => console.warn(...fmt('WARN ', args)),
  error: (...args) => console.error(...fmt('ERROR', args))
}
