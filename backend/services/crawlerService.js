const puppeteer = require('puppeteer')
const { assertSafeUrl } = require('../utils/urlGuard')
const { createLimiter } = require('../utils/limiter')
const { intEnv } = require('../config/env')
const { extractFacts } = require('./pageFacts')

// Не больше N браузеров одновременно — иначе сервер падает по памяти
const limit = createLimiter(intEnv('CRAWLER_CONCURRENCY', 2))

// Коды ошибок:
//   site_unreachable — сайт действительно недоступен (DNS, отказ соединения, ответ 4xx/5xx). Повторять бессмысленно.
//   crawler_failed   — сбой на нашей стороне (не запустился браузер, упала вкладка, таймаут загрузки). Повторяется.
const UNREACHABLE_NET = /net::ERR_(NAME_NOT_RESOLVED|NAME_RESOLUTION_FAILED|CONNECTION_REFUSED|CONNECTION_RESET|ADDRESS_UNREACHABLE|CERT_|SSL_|BAD_SSL|TOO_MANY_REDIRECTS|EMPTY_RESPONSE|INVALID_RESPONSE)/

function codedError(code, message) {
  const err = new Error(message)
  err.code = code
  return err
}

async function crawl(url) {
  let browser
  try {
    browser = await deps.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      timeout: 30000
    })
  } catch (error) {
    throw codedError('crawler_failed', 'Не запустился браузер: ' + error.message)
  }

  try {
    const page = await browser.newPage()
    // Первый экран считается по типичному ноутбуку
    await page.setViewport({ width: 1440, height: 900 })
    page.setDefaultTimeout(30000)

    let heaviest = null
    page.on('response', response => {
      try {
        if (response.request().resourceType() !== 'image') return
        const bytes = Number(response.headers()['content-length'])
        if (Number.isFinite(bytes) && (!heaviest || bytes > heaviest.bytes)) heaviest = { url: response.url(), bytes }
      } catch { /* ответ без заголовков */ }
    })

    // Каждый запрос страницы (включая редиректы) проверяем на SSRF
    await page.setRequestInterception(true)
    page.on('request', async request => {
      try {
        const reqUrl = request.url()
        if (reqUrl.startsWith('data:') || reqUrl.startsWith('blob:')) return request.continue()
        if (request.resourceType() === 'media') return request.abort()
        await assertSafeUrl(reqUrl)
        request.continue()
      } catch {
        request.abort('blockedbyclient').catch(() => {})
      }
    })

    let response
    try {
      // Ждём DOM, затем до 15 с — затишья в сети. На сайтах с постоянными запросами (счётчики, чаты)
      // затишья может не быть совсем: тогда берём то, что успело загрузиться, а не падаем по таймауту.
      response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 })
      await page.waitForNetworkIdle({ idleTime: 800, timeout: 15000 }).catch(() => {})
    } catch (error) {
      if (UNREACHABLE_NET.test(error.message)) throw codedError('site_unreachable', 'Сайт недоступен: ' + error.message)
      throw codedError('crawler_failed', 'Страница не загрузилась: ' + error.message)
    }
    if (!response) throw codedError('crawler_failed', 'Пустой ответ сайта')
    if (response.status() >= 400) throw codedError('site_unreachable', `Сайт ответил кодом ${response.status()}`)

    const pageData = await page.evaluate(extractFacts)
    // Самая тяжёлая картинка — по ответам сети (размер файла недоступен из скрипта страницы)
    if (pageData.images) pageData.images.heaviest = heaviest ? { url: heaviest.url.slice(0, 150), kb: Math.round(heaviest.bytes / 1024) } : null

    return { textData: pageData }
  } finally {
    await browser.close().catch(() => {})
  }
}

async function captureAndExtract(url) {
  try {
    return await limit(() => crawl(url))
  } catch (error) {
    if (error.code === 'site_unreachable' || error.code === 'crawler_failed') throw error
    // Всё прочее (упала вкладка, ошибка скрипта на странице) — сбой на нашей стороне
    throw codedError('crawler_failed', 'Сбой браузера: ' + error.message)
  }
}

// deps подменяются в тестах
const deps = { launch: opts => puppeteer.launch(opts) }

module.exports = { captureAndExtract, deps }
