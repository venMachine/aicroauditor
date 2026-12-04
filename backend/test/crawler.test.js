// Сбор фактов со страницы, где блок ниже первого экрана скрыт через content-visibility: auto.
// Настоящий Chromium (puppeteer), страница задаётся через setContent — без сети.
const test = require('node:test')
const assert = require('node:assert')
const puppeteer = require('puppeteer')
const { extractFacts } = require('../services/pageFacts')

// Блок цен ниже запаса, в котором Chromium отрисовывает content-visibility: auto заранее
const HTML = `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<style>
  body { margin: 0; font: 16px sans-serif; }
  .hero { height: 4000px; background: #eef; }
  .far { content-visibility: auto; contain-intrinsic-size: auto 900px; }
</style></head><body>
  <section class="hero"><h1>Заголовок</h1></section>
  <section class="far" id="pricing"><h2>Цены</h2><p>Один аудит — 999 ₽</p><style>.x{}</style></section>
</body></html>`

test('цены из блока с content-visibility: auto попадают в факты, страница и скриншоты не меняются', { timeout: 60000 }, async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] })
  try {
    const open = async () => {
      const page = await browser.newPage()
      await page.setViewport({ width: 1024, height: 700 })
      await page.setContent(HTML, { waitUntil: 'load' })
      // До первой отрисовки браузер ещё не решил, какие блоки пропускать: ждём два кадра
      await page.bringToFront()
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      return page
    }

    const page = await open()
    // Браузер действительно пропускает блок в innerText — иначе тест ничего не проверяет
    assert.equal(await page.evaluate(() => document.body.innerText.includes('999')), false)

    // Эталон: такая же страница, с которой факты не собирали
    const clean = await open()
    const cleanView = await clean.screenshot()
    const cleanFull = await clean.screenshot({ fullPage: true })
    await page.bringToFront()

    const facts = await page.evaluate(extractFacts)
    assert.equal(facts.prices.found, true)
    assert.equal(facts.prices.rubleSign, true)
    assert.ok(facts.prices.examples.some(p => p.includes('999')), JSON.stringify(facts.prices))

    // Блок по-прежнему не отрисован, скриншоты как у нетронутой страницы
    assert.equal(await page.evaluate(() => document.body.innerText.includes('999')), false)
    assert.ok(cleanView.equals(await page.screenshot()), 'первый экран изменился')
    assert.ok(cleanFull.equals(await page.screenshot({ fullPage: true })), 'полная страница изменилась')
  } finally {
    await browser.close()
  }
})
