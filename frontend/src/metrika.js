// Цели Яндекс Метрики. Счётчик подключён в index.html; идентификаторы целей совпадают с настройками в Метрике.
// Если счётчик не загрузился (блокировщик, нет сети), цели просто не отправляются.
export const YM_ID = 114893595

export function reachGoal(goal) {
  if (typeof window === 'undefined' || typeof window.ym !== 'function') return
  try { window.ym(YM_ID, 'reachGoal', goal) } catch { /* аналитика не должна ломать страницу */ }
}

// Цель, которая должна уйти один раз на объект (аудит, платёж) даже после перезагрузки страницы
export function reachGoalOnce(goal, id) {
  const key = `ym_goal_${goal}_${id}`
  try {
    if (localStorage.getItem(key)) return
    localStorage.setItem(key, '1')
  } catch { /* без localStorage — без защиты от повтора */ }
  reachGoal(goal)
}

// Переходы внутри SPA Метрика сама не считает (проверено на проде 05.12.2026) — шлём хит из роутера.
// Первую загрузку считает счётчик в index.html; смена только query/hash (тот же путь) — не новая страница.
export function trackPageViews(router) {
  router.afterEach((to, from, failure) => {
    if (failure || !from.matched.length || to.path === from.path) return
    if (typeof window.ym !== 'function') return
    const origin = window.location.origin
    try { window.ym(YM_ID, 'hit', origin + to.fullPath, { referer: origin + from.fullPath }) } catch { /* не мешаем навигации */ }
  })
}
