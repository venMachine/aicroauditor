// Проверка URL, который присылает пользователь: схема, длина и защита от SSRF
// (запрет обращений к localhost, внутренним сетям и метаданным облака).
const dns = require('dns').promises
const net = require('net')

class UnsafeUrlError extends Error {
  constructor(code) {
    super(code)
    this.code = code
  }
}

function isPrivateIPv4(ip) {
  const p = ip.split('.').map(Number)
  if (p.length !== 4 || p.some(n => Number.isNaN(n))) return true
  const [a, b] = p
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) ||           // link-local, метаданные облака
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224                               // multicast и зарезервированные
  )
}

function isPrivateIP(ip) {
  if (net.isIPv4(ip)) return isPrivateIPv4(ip)
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase()
    if (lower === '::' || lower === '::1') return true
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (mapped) return isPrivateIPv4(mapped[1])
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(lower)
  }
  return true
}

// Нормализует ввод пользователя: добавляет https://, проверяет схему и длину.
function normalizeUrl(input) {
  if (typeof input !== 'string') throw new UnsafeUrlError('invalid_url')
  let raw = input.trim()
  if (!raw || raw.length > 2048) throw new UnsafeUrlError('invalid_url')
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = 'https://' + raw
  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    throw new UnsafeUrlError('invalid_url')
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new UnsafeUrlError('invalid_url')
  if (parsed.username || parsed.password) throw new UnsafeUrlError('invalid_url')
  if (parsed.port && !['80', '443', '8080', '8443'].includes(parsed.port)) throw new UnsafeUrlError('unsafe_url')
  const host = parsed.hostname.replace(/^\[|\]$/g, '')
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new UnsafeUrlError('unsafe_url')
  }
  if (!net.isIP(host) && !host.includes('.')) throw new UnsafeUrlError('invalid_url')
  parsed.hash = ''
  return parsed.toString()
}

const hostCache = new Map()
const DNS_TIMEOUT_MS = 5000

// Резолвит хост и проверяет, что все адреса публичные. Кэширует результат на 5 минут.
async function assertPublicHost(hostname, lookup = dns.lookup, timeoutMs = DNS_TIMEOUT_MS) {
  const host = hostname.replace(/^\[|\]$/g, '')
  if (net.isIP(host)) {
    if (isPrivateIP(host)) throw new UnsafeUrlError('unsafe_url')
    return
  }
  const cached = hostCache.get(host)
  if (cached && cached.expires > Date.now()) {
    if (!cached.ok) throw new UnsafeUrlError('unsafe_url')
    return
  }
  let addresses
  try {
    // DNS не дольше 5 с: зависший резолвер не должен держать запуск аудита
    let timer
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('DNS timeout')), timeoutMs) })
    addresses = await Promise.race([lookup(host, { all: true }), timeout]).finally(() => clearTimeout(timer))
  } catch {
    throw new UnsafeUrlError('unresolvable_url')
  }
  const ok = addresses.length > 0 && addresses.every(a => !isPrivateIP(a.address))
  hostCache.set(host, { ok, expires: Date.now() + 5 * 60 * 1000 })
  if (hostCache.size > 1000) hostCache.delete(hostCache.keys().next().value)
  if (!ok) throw new UnsafeUrlError('unsafe_url')
}

async function assertSafeUrl(url, lookup) {
  const parsed = new URL(url)
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new UnsafeUrlError('unsafe_url')
  await assertPublicHost(parsed.hostname, lookup)
}

module.exports = { normalizeUrl, assertSafeUrl, assertPublicHost, isPrivateIP, UnsafeUrlError }
