// Ограничитель параллельных задач (например, не больше N браузеров Puppeteer одновременно).
function createLimiter(concurrency) {
  let active = 0
  const queue = []

  const next = () => {
    if (active >= concurrency || queue.length === 0) return
    active++
    const { fn, resolve, reject } = queue.shift()
    Promise.resolve()
      .then(fn)
      .then(resolve, reject)
      .finally(() => {
        active--
        next()
      })
  }

  const run = fn => new Promise((resolve, reject) => {
    queue.push({ fn, resolve, reject })
    next()
  })

  run.stats = () => ({ active, queued: queue.length })
  return run
}

module.exports = { createLimiter }
