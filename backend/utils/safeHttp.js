// GET-запрос к внешнему сайту с проверкой каждого редиректа на SSRF.
const axios = require('axios')
const { assertSafeUrl } = require('./urlGuard')

const DEFAULT_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 AICROAuditor'

async function safeGet(url, options = {}) {
  const { maxRedirects = 5, ...rest } = options
  let current = url
  for (let i = 0; i <= maxRedirects; i++) {
    await assertSafeUrl(current)
    const response = await axios.get(current, {
      timeout: 15000,
      maxContentLength: 5 * 1024 * 1024,
      responseType: 'text',
      ...rest,
      headers: { 'User-Agent': DEFAULT_UA, ...(rest.headers || {}) },
      maxRedirects: 0,
      validateStatus: s => s >= 200 && s < 400
    })
    if (response.status >= 300 && response.headers.location) {
      current = new URL(response.headers.location, current).toString()
      continue
    }
    response.finalUrl = current
    return response
  }
  throw new Error('Слишком много редиректов')
}

module.exports = { safeGet }
