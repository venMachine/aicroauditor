const axios = require('axios')
const https = require('https')
const crypto = require('crypto')

class SecurityService {
  // ===== ПРОВЕРКА SSL/HTTPS =====
  static async checkSSL(url) {
    try {
      const parsedUrl = new URL(url)
      const hostname = parsedUrl.hostname
      
      const result = {
        hasSSL: url.startsWith('https://'),
        isValid: false,
        expiresIn: null,
        issuer: null,
        validFrom: null,
        validTo: null,
        details: []
      }

      if (!result.hasSSL) {
        result.details.push('❌ Сайт не использует HTTPS')
        return result
      }

      // Проверяем сертификат
      try {
        const response = await axios.get(url, {
          httpsAgent: new https.Agent({
            rejectUnauthorized: false
          }),
          timeout: 10000
        })

        const cert = response.request?.socket?.getPeerCertificate()
        
        if (cert && cert.valid_from) {
          result.isValid = true
          result.issuer = cert.issuer?.CN || 'Неизвестно'
          result.validFrom = new Date(cert.valid_from).toLocaleDateString('ru-RU')
          result.validTo = new Date(cert.valid_to).toLocaleDateString('ru-RU')
          
          // Проверяем срок действия
          const now = new Date()
          const validTo = new Date(cert.valid_to)
          const daysLeft = Math.ceil((validTo - now) / (1000 * 60 * 60 * 24))
          
          result.expiresIn = daysLeft
          
          if (daysLeft < 30) {
            result.details.push(`⚠️ Сертификат истекает через ${daysLeft} дней`)
          } else if (daysLeft < 90) {
            result.details.push(`ℹ️ Сертификат истекает через ${daysLeft} дней`)
          } else {
            result.details.push(`✅ Сертификат действителен (${daysLeft} дней)`)

            // Проверяем HSTS
            const hsts = response.headers['strict-transport-security']
            if (hsts) {
              result.details.push('✅ HSTS включен')
            } else {
              result.details.push('⚠️ HSTS не настроен')
            }
          }
        } else {
          result.details.push('❌ Не удалось получить данные сертификата')
        }
      } catch (certError) {
        result.details.push(`❌ Ошибка проверки сертификата: ${certError.message}`)
      }

      return result

    } catch (error) {
      return {
        hasSSL: false,
        isValid: false,
        details: [`❌ Ошибка: ${error.message}`]
      }
    }
  }

  // ===== ПРОВЕРКА УЯЗВИМОСТЕЙ (XSS, SQL инъекции) =====
  static async checkVulnerabilities(url) {
    try {
      const results = {
        xss: { status: 'Проверяется', issues: [] },
        sql: { status: 'Проверяется', issues: [] },
        headers: { status: 'Проверяется', issues: [] },
        cookies: { status: 'Проверяется', issues: [] },
        score: 100,
        details: []
      }

      // Получаем HTML страницы
      const response = await axios.get(url, {
        timeout: 15000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      })

      const html = response.data
      const headers = response.headers

      // === 1. XSS проверка ===
      // Проверяем наличие потенциально опасных конструкций
      const xssPatterns = [
        /<script[^>]*>.*?<\/script>/gi,
        /on\w+\s*=\s*["'][^"']*["']/gi,
        /javascript:/gi,
        /<iframe[^>]*>/gi,
        /<object[^>]*>/gi,
        /<embed[^>]*>/gi
      ]

      let xssIssues = []
      xssPatterns.forEach((pattern, index) => {
        const matches = html.match(pattern)
        if (matches && matches.length > 0) {
          const names = ['JavaScript', 'on-события', 'javascript:', 'iframe', 'object', 'embed']
          xssIssues.push(`Обнаружено ${matches.length} потенциально опасных ${names[index] || 'элементов'}`)
        }
      })

      if (xssIssues.length > 0) {
        results.xss.status = '⚠️ Требует внимания'
        results.xss.issues = xssIssues
        results.score -= xssIssues.length * 5
        results.details.push(`⚠️ XSS риски: ${xssIssues.length} потенциальных уязвимостей`)
      } else {
        results.xss.status = '✅ Безопасно'
        results.details.push('✅ XSS уязвимости не обнаружены')
      }

      // === 2. SQL инъекции ===
      // Проверяем параметры в URL и формах
      const sqlPatterns = [
        /['"]\s*(OR|AND)\s*['"]/i,
        /--/g,
        /\/\*/g,
        /\b(UNION|SELECT|INSERT|UPDATE|DELETE|DROP)\b/i
      ]

      let sqlIssues = []
      // Проверяем URL параметры
      const urlParams = new URL(url).searchParams
      for (const [key, value] of urlParams) {
        sqlPatterns.forEach(pattern => {
          if (pattern.test(key) || pattern.test(value)) {
            sqlIssues.push(`Параметр "${key}" содержит потенциально опасные символы`)
          }
        })
      }

      // Проверяем формы
      const formPatterns = /<form[^>]*action\s*=\s*["'][^"']*["'][^>]*>/gi
      const forms = html.match(formPatterns) || []
      
      forms.forEach(form => {
        if (form.includes('method="get"') || form.includes("method='get'")) {
          sqlIssues.push('Обнаружена GET-форма (может быть уязвима для SQL инъекций)')
        }
      })

      if (sqlIssues.length > 0) {
        results.sql.status = '⚠️ Требует внимания'
        results.sql.issues = sqlIssues.slice(0, 5)
        results.score -= sqlIssues.length * 3
        results.details.push(`⚠️ SQL риски: ${sqlIssues.length} потенциальных уязвимостей`)
      } else {
        results.sql.status = '✅ Безопасно'
        results.details.push('✅ SQL инъекции не обнаружены')
      }

      // === 3. Заголовки безопасности ===
      const securityHeaders = {
        'x-frame-options': 'Защита от Clickjacking',
        'x-content-type-options': 'Защита от MIME-сниффинга',
        'x-xss-protection': 'XSS защита',
        'content-security-policy': 'CSP (Content Security Policy)',
        'referrer-policy': 'Referrer Policy'
      }

      let headerIssues = []
      Object.keys(securityHeaders).forEach(header => {
        if (!headers[header]) {
          headerIssues.push(`Отсутствует заголовок ${header} (${securityHeaders[header]})`)
        }
      })

      if (headerIssues.length > 0) {
        results.headers.status = '⚠️ Требует внимания'
        results.headers.issues = headerIssues
        results.score -= headerIssues.length * 2
        results.details.push(`⚠️ Отсутствуют ${headerIssues.length} заголовков безопасности`)
      } else {
        results.headers.status = '✅ Хорошо'
        results.details.push('✅ Все основные заголовки безопасности присутствуют')
      }

      // === 4. Cookies ===
      const cookies = response.headers['set-cookie'] || []
      if (cookies.length > 0) {
        let cookieIssues = []
        cookies.forEach(cookie => {
          if (!cookie.includes('Secure')) {
            cookieIssues.push('Cookie без флага Secure')
          }
          if (!cookie.includes('HttpOnly')) {
            cookieIssues.push('Cookie без флага HttpOnly')
          }
          if (!cookie.includes('SameSite')) {
            cookieIssues.push('Cookie без флага SameSite')
          }
        })

        if (cookieIssues.length > 0) {
          results.cookies.status = '⚠️ Требует внимания'
          results.cookies.issues = [...new Set(cookieIssues)]
          results.score -= cookieIssues.length * 3
          results.details.push(`⚠️ Проблемы с cookies: ${cookieIssues.length}`)
        } else {
          results.cookies.status = '✅ Безопасно'
          results.details.push('✅ Cookies настроены безопасно')
        }
      } else {
        results.cookies.status = 'ℹ️ Нет cookies'
        results.details.push('ℹ️ Cookies не обнаружены')
      }

      // Нормализуем оценку
      results.score = Math.max(Math.min(results.score, 100), 0)
      results.score = Math.round(results.score)

      return results

    } catch (error) {
      return {
        xss: { status: '❌ Ошибка', issues: [] },
        sql: { status: '❌ Ошибка', issues: [] },
        headers: { status: '❌ Ошибка', issues: [] },
        cookies: { status: '❌ Ошибка', issues: [] },
        score: 0,
        details: [`❌ Ошибка проверки: ${error.message}`]
      }
    }
  }

  // ===== ПРОВЕРКА ПОЛИТИКИ КОНФИДЕНЦИАЛЬНОСТИ =====
  static async checkPrivacyPolicy(url) {
    try {
      const result = {
        hasPolicy: false,
        url: null,
        foundOnPages: [],
        score: 0,
        details: []
      }

      // Проверяем распространённые пути
      const paths = [
        '/privacy',
        '/privacy-policy',
        '/policy',
        '/privacy-policy.html',
        '/privacy.html',
        '/docs/privacy',
        '/legal/privacy',
        '/pages/privacy-policy'
      ]

      const baseUrl = new URL(url).origin

      for (const path of paths) {
        try {
          const fullUrl = `${baseUrl}${path}`
          const response = await axios.get(fullUrl, {
            timeout: 5000,
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
          })

          if (response.status === 200 && response.data.length > 0) {
            result.hasPolicy = true
            result.url = fullUrl
            result.foundOnPages.push(fullUrl)
            
            // Проверяем наличие ключевых терминов
            const html = response.data.toLowerCase()
            const terms = [
              'конфиденциальность',
              'personal data',
              'персональные данные',
              'cookies',
              'gdpr',
              '152-фз',
              'policy',
              'data protection'
            ]
            
            const foundTerms = terms.filter(term => html.includes(term.toLowerCase()))
            result.score = Math.round((foundTerms.length / terms.length) * 100)
            result.details.push(`✅ Политика конфиденциальности найдена: ${fullUrl}`)
            result.details.push(`ℹ️ Обнаружено ${foundTerms.length} ключевых терминов`)
            break
          }
        } catch (e) {
          // Игнорируем 404, продолжаем проверку
        }
      }

      if (!result.hasPolicy) {
        result.details.push('❌ Политика конфиденциальности не найдена')
        result.details.push('💡 Рекомендация: Создать страницу с политикой конфиденциальности')
      }

      return result

    } catch (error) {
      return {
        hasPolicy: false,
        details: [`❌ Ошибка: ${error.message}`]
      }
    }
  }

  // ===== ПОЛНЫЙ АУДИТ БЕЗОПАСНОСТИ =====
  static async runSecurityAudit(url) {
    console.log('🔒 Запуск аудита безопасности...')
    
    const results = {
      ssl: await this.checkSSL(url),
      vulnerabilities: await this.checkVulnerabilities(url),
      privacyPolicy: await this.checkPrivacyPolicy(url),
      summary: {
        overallScore: 0,
        status: '',
        criticalIssues: [],
        recommendations: []
      }
    }

    // Вычисляем общую оценку
    let totalScore = 0
    let scoreCount = 0

    if (results.ssl.isValid) {
      totalScore += 30
    } else if (results.ssl.hasSSL) {
      totalScore += 15
    }
    scoreCount++

    if (results.vulnerabilities.score) {
      totalScore += results.vulnerabilities.score * 0.3
      scoreCount++
    }

    if (results.privacyPolicy.hasPolicy) {
      totalScore += 20
    } else {
      totalScore += 5
    }
    scoreCount++

    const overallScore = Math.round(totalScore / scoreCount)
    results.summary.overallScore = overallScore

    // Определяем статус
    if (overallScore >= 80) {
      results.summary.status = '✅ Отлично'
    } else if (overallScore >= 60) {
      results.summary.status = '⚠️ Требует улучшения'
    } else {
      results.summary.status = '❌ Критично'
    }

    // Собираем критические проблемы
    if (!results.ssl.isValid) {
      results.summary.criticalIssues.push('SSL/HTTPS не настроен или невалидный')
    }

    if (results.vulnerabilities.xss.status.includes('⚠️')) {
      results.summary.criticalIssues.push('Обнаружены потенциальные XSS уязвимости')
    }

    if (!results.privacyPolicy.hasPolicy) {
      results.summary.criticalIssues.push('Отсутствует политика конфиденциальности')
    }

    // Рекомендации
    if (!results.ssl.isValid) {
      results.summary.recommendations.push('Установите и настройте SSL сертификат')
    }

    if (results.vulnerabilities.xss.status.includes('⚠️')) {
      results.summary.recommendations.push('Проверьте и экранируйте пользовательский ввод')
    }

    if (!results.privacyPolicy.hasPolicy) {
      results.summary.recommendations.push('Создайте страницу политики конфиденциальности')
    }

    if (results.vulnerabilities.headers.status.includes('⚠️')) {
      results.summary.recommendations.push('Добавьте недостающие заголовки безопасности')
    }

    console.log(' Аудит безопасности завершен')
    return results
  }
}

module.exports = SecurityService