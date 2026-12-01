// Поиск пользователя по email без учёта регистра (старые записи могли сохраниться с заглавными буквами).
const escapeRegExp = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const emailQuery = email => ({ email: new RegExp(`^${escapeRegExp(email)}$`, 'i') })

module.exports = { escapeRegExp, emailQuery }
