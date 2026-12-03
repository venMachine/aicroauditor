const puppeteer = require('puppeteer')
const { assertSafeUrl } = require('../utils/urlGuard')
const { createLimiter } = require('../utils/limiter')
const { intEnv } = require('../config/env')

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
    await page.setViewport({ width: 1920, height: 1080 })
    page.setDefaultTimeout(30000)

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
      response = await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 })
    } catch (error) {
      if (UNREACHABLE_NET.test(error.message)) throw codedError('site_unreachable', 'Сайт недоступен: ' + error.message)
      throw codedError('crawler_failed', 'Страница не загрузилась: ' + error.message)
    }
    if (!response) throw codedError('crawler_failed', 'Пустой ответ сайта')
    if (response.status() >= 400) throw codedError('site_unreachable', `Сайт ответил кодом ${response.status()}`)

    const pageData = await page.evaluate(() => {
      const text = el => (el.innerText || '').trim()
      const headlines = Array.from(document.querySelectorAll('h1, h2, h3')).map(text).filter(Boolean).slice(0, 30)
      const buttons = Array.from(document.querySelectorAll('button, a.button, .btn, [role="button"], input[type="submit"]'))
        .map(el => text(el) || el.value || '').filter(Boolean).slice(0, 30)
      const paragraphs = Array.from(document.querySelectorAll('p')).map(text).filter(Boolean).slice(0, 15)
      const metaTags = {
        title: document.title || null,
        description: document.querySelector('meta[name="description"]')?.getAttribute('content') || null,
        robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || null
      }
      const images = Array.from(document.querySelectorAll('img')).slice(0, 20).map(img => ({
        src: img.getAttribute('src') || null,
        alt: img.getAttribute('alt'),
        loading: img.getAttribute('loading') || null
      }))
      const links = Array.from(document.querySelectorAll('a')).slice(0, 30).map(a => ({
        href: a.getAttribute('href') || null,
        text: text(a).slice(0, 50)
      }))
      return { headlines, buttons, paragraphs, metaTags, images, links }
    })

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
