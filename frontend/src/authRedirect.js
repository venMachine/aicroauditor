// Куда вернуть человека после входа или регистрации (например, к оплате выбранного тарифа).
// Принимаем только свои пути: «/…», но не «//host» и не «/\host» — иначе это открытый редирект.
const KEY = 'aicro_after_login'

export function safeRedirect(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : null
}

// Вход через Google уходит на сервер и возвращается на /auth/callback без query — адрес держим в sessionStorage
export function rememberRedirect(value) {
  try {
    const safe = safeRedirect(value)
    if (safe) sessionStorage.setItem(KEY, safe)
    else sessionStorage.removeItem(KEY)
  } catch { /* приватный режим: вернём в кабинет */ }
}

export function takeRedirect() {
  try {
    const value = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    return safeRedirect(value)
  } catch {
    return null
  }
}
