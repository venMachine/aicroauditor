// Настройка axios: токен ставится сразу при загрузке модуля (до монтирования страниц),
// а ответ 401 разлогинивает пользователя.
import axios from 'axios'

const TOKEN_KEY = 'token'

export function readToken() {
  try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
}

export function saveToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch { /* приватный режим — работаем без сохранения */ }
  if (token) axios.defaults.headers.common.Authorization = `Bearer ${token}`
  else delete axios.defaults.headers.common.Authorization
}

const initial = readToken()
if (initial) axios.defaults.headers.common.Authorization = `Bearer ${initial}`

let unauthorizedHandler = null
export function onUnauthorized(fn) { unauthorizedHandler = fn }

axios.interceptors.response.use(
  response => response,
  error => {
    const url = error.config?.url || ''
    if (error.response?.status === 401 && !url.includes('/api/auth/login') && unauthorizedHandler) {
      unauthorizedHandler()
    }
    return Promise.reject(error)
  }
)

// Текст ошибки для пользователя: по коду из API (errors.<code>) или общий
export function apiErrorMessage(error, t) {
  if (!error?.response) return t('errors.network')
  const code = error.response.data?.code
  if (code) {
    const key = `errors.${code}`
    const msg = t(key)
    if (msg !== key) return msg
  }
  if (error.response.status === 429) return t('errors.rate_limited')
  return t('errors.generic')
}

function saveBlob(data, filename) {
  const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export async function downloadAuditPdf(id, lang) {
  const response = await axios.post(`/api/audit/${id}/pdf`, { lang }, { responseType: 'blob' })
  saveBlob(response.data, `audit-report-${id}.pdf`)
}

// PDF по публичной ссылке «Поделиться» (без входа)
export async function downloadSharedPdf(token, lang) {
  const response = await axios.get(`/api/audit/shared/${encodeURIComponent(token)}/pdf`, { params: { lang }, responseType: 'blob' })
  saveBlob(response.data, `audit-report-${token}.pdf`)
}
