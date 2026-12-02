// Пререндер публичных страниц после `vite build`: серверный рендер Vue → dist/<путь>/index.html.
// Экран виден сразу, ещё до загрузки JS (быстрее первый показ на телефонах, контент видят поисковики),
// а в браузере разметка «оживляется» гидратацией (main.js), без повторного построения страницы.
// Без внешних зависимостей: Vite (SSR-сборка) и vue/server-renderer уже есть в проекте.
import { build } from 'vite'
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROUTES = ['/new']

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const ssrOut = path.join(root, 'dist-ssr')

await build({
  root,
  logLevel: 'warn',
  build: { ssr: 'src/entry-server.js', outDir: ssrOut, emptyOutDir: true, copyPublicDir: false }
})

const { render } = await import(pathToFileURL(path.join(ssrOut, 'entry-server.mjs')).href)
const shell = await readFile(path.join(dist, 'index.html'), 'utf8')

try {
  for (const route of ROUTES) {
    const appHtml = await render(route)
    if (!appHtml || appHtml.length < 1000) throw new Error(`пустой рендер ${route}`)
    const html = shell.replace('<div id="app"></div>', `<div id="app">${appHtml}</div>`)
    const outDir = path.join(dist, route)
    await mkdir(outDir, { recursive: true })
    await writeFile(path.join(outDir, 'index.html'), html)
    console.log(`[prerender] ${route} → ${path.relative(root, path.join(outDir, 'index.html'))} (${Math.round(html.length / 1024)} КБ)`)
  }
} finally {
  await rm(ssrOut, { recursive: true, force: true })
}
