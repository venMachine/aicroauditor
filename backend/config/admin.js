// Администраторы — почты из ADMIN_EMAILS (через запятую, без учёта регистра). Пусто — админки нет ни у кого.
function adminEmails() {
  return (process.env.ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
}

const isAdminEmail = email => typeof email === 'string' && adminEmails().includes(email.trim().toLowerCase())

module.exports = { adminEmails, isAdminEmail }
