// Пререндер публичных страниц после `vite build`: серверный рендер Vue → dist/<путь>/index.html.
// Экран виден сразу, ещё до загрузки JS (быстрее первый показ на телефонах, контент видят поисковики),
// а в браузере разметка «оживляется» гидратацией (main.js), без повторного построения страницы.
// Без внешних зависимостей: Vite (SSR-сборка) и vue/server-renderer уже есть в проекте.
import { build } from 'vite'
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// file — куда положить готовую страницу. Главную нельзя класть в dist/index.html: это общий
// SPA-фолбэк для всех маршрутов. nginx отдаёт home.html только на точный адрес «/» (location = /).
const ROUTES = [{ path: '/', file: 'home.html' }]

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const ssrOut = path.join(root, 'dist-ssr')

await build({
  root,
  logLevel: 'warn',
  build: { ssr: 'src/entry-server.js', outDir: ssrOut, emptyOutDir: true, copyPublicDir: false }
})

const { render } = await import(pathToFileURL(path.join(ssrOut, 'entry-server.mjs')).href)
let shell = await readFile(path.join(dist, 'index.html'), 'utf8')
// Предзагрузка кириллических шрифтов (font-display: optional в fonts.css): без неё на страницах,
// которые рисует JS, шрифт запрашивается поздно и браузер остаётся на запасном до конца просмотра.
// Пишется и в общий index.html (все маршруты), и в пререндеренную главную.
const { readdir } = await import('node:fs/promises')
const assets = await readdir(path.join(dist, 'assets'))
const preload = ['unbounded-cyrillic-700-normal', 'unbounded-cyrillic-500-normal', 'golos-text-cyrillic-400-normal', 'golos-text-cyrillic-600-normal']
  .map(name => assets.find(f => f.startsWith(name) && f.endsWith('.woff2')))
  .filter(Boolean)
  .map(f => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin>`)
  .join('')
if (preload && !shell.includes('rel="preload"')) {
  shell = shell.replace('</head>', `${preload}</head>`)
  await writeFile(path.join(dist, 'index.html'), shell)
}

try {
  for (const { path: route, file } of ROUTES) {
    const appHtml = await render(route)
    if (!appHtml || appHtml.length < 1000) throw new Error(`пустой рендер ${route}`)
    const html = shell.replace('<div id="app"></div>', `<div id="app">${appHtml}</div>`)
    const out = path.join(dist, file)
    await mkdir(path.dirname(out), { recursive: true })
    await writeFile(out, html)
    console.log(`[prerender] ${route} → ${path.relative(root, out)} (${Math.round(html.length / 1024)} КБ)`)
  }
} finally {
  await rm(ssrOut, { recursive: true, force: true })
}
