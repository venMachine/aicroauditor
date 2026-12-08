# AI CRO Auditor (aicroauditor.com)

Сервис AI-аудита сайта по одной ссылке. Пользователь вводит URL, сервер открывает страницу в Puppeteer, снимает метрики PageSpeed/CrUX, делает пассивную проверку безопасности и отправляет данные в LLM. Модель возвращает JSON-отчёт: общая оценка, главные проблемы, SEO, UX/UI, план работ и прогноз. Один аудит стоит один кредит. Кредиты покупаются через ЮKassa, первый аудит бесплатный.

Владелец — Илья. Общаемся по-русски, правки только после его «одобряю», выкладку запускаем только по его команде.

## Стек

- **backend/**: Node 20+ (локально 22), Express 4, MongoDB (mongoose 8), passport (Google OAuth, без сессий), JWT, Puppeteer 22, axios, pdfkit (шрифт DejaVu из `dejavu-fonts-ttf`), helmet, express-rate-limit, SDK `openai` (обращается к AITunnel, OpenAI-совместимому API).
- **frontend/**: Vue 3 (`<script setup>`), Vite 5, Pinia, vue-router 4, vue-i18n 9 (ru/en), axios, SCSS. Яндекс Метрика (114893595) подключена в `index.html`, GA4 убран (05.12.2026). Главная и отчёт: шрифты Unbounded и Golos Text (локально, @fontsource), GSAP + Lenis только на главной и только на десктопе (динамический импорт).
- **Оплата:** ЮKassa (redirect + HTTP-уведомления). Lemon Squeezy удалён.

## Локальный запуск

```bash
# бэкенд
cd backend
cp .env.example .env   # заполнить значения
npm install
npm run dev            # nodemon, порт 5000
npm test               # node:test, без базы и внешних API

# фронтенд (в другом терминале)
cd frontend
npm install
npm run dev            # http://localhost:5173, /api проксируется на :5000
npm run build          # сборка в frontend/dist
```

Важно: в локальном `backend/.env` может лежать продовая строка `MONGODB_URI`. Не запускайте локальный сервер на боевой базе без необходимости, для экспериментов используйте отдельную базу.

## Структура

```
backend/
  server.js               createApp() + start(): helmet, CORS, rate limit, маршруты, health, обработчик ошибок
  config/env.js           проверка обязательных env, intEnv()
  config/plans.js         тарифы (сумма, кредиты) — единый источник правды
  config/passport.js      Google OAuth (session: false)
  config/admin.js         почты администраторов из ADMIN_EMAILS
  middleware/auth.js      проверка JWT (Bearer)
  middleware/requireAdmin.js  JWT + проверка администратора по ADMIN_EMAILS
  models/                 User, Audit (status: processing|done|failed), Payment, PromoCode, PromoRedemption, EmailCampaign, EmailLog
  routes/auth.js          register / login / google / profile
  routes/admin.js         пользователи и CSV, рассылки, промокоды (только админ)
  routes/mail.js          публичная отписка по подписанному токену
  routes/audit.js         run (202, фоновый запуск), список, один аудит, удаление, PDF, ссылка «Поделиться» (share/shared)
  routes/payment.js       create, webhook/yookassa, history
  routes/webhook.js       старый адрес /webhook/yookassa → тот же обработчик
  services/auditRunner.js фоновое выполнение: попытки ИИ, метка «жив», продолжение после перезапуска
  services/credits.js     списание и возврат кредита (транзакции MongoDB)
  services/crawlerService.js  Puppeteer (не больше CRAWLER_CONCURRENCY одновременно, SSRF-фильтр запросов)
  services/metricsService.js  PageSpeed + CrUX; при сбое null, а не выдуманные значения
  services/aiService.js   вызов модели (response_format: json_schema, AbortController), без своих повторов
  services/auditPrompt.js промпт: один шаблон с параметром языка, PAGE_DATA отдельным JSON-блоком (до ~4000 симв.), JSON-схема ответа
  services/pageFacts.js   факты страницы для промпта (выполняется в браузере): H1–H3, первый экран и CTA, формы, цены, контакты, доверие, картинки, ссылки, OG, schema. Текст блоков `content-visibility: auto` вне экрана берётся из textContent (innerText их пропускает), страница при этом не меняется
  utils/metricFormat.js   подписи и единицы метрик скорости (0,3 с; 120 мс), TTFB: field (CrUX) или lab (без сетевой задержки)
  utils/securityHeaders.js строки заголовков безопасности «есть/нет» для отчёта и PDF
  utils/subscores.js      подоценки (конверсия, UX, SEO, скорость, безопасность) — один источник для API (поле `subscores`) и PDF
  utils/reportCheck.js    проверка ответа по схеме, запрет цифр без источника, общая оценка по весам, раскладка в формат страницы и PDF
  services/securityService.js пассивная проверка: TLS, заголовки, cookies, политика конфиденциальности
  services/paymentService.js  обработка уведомлений ЮKassa (перепроверка через API, идемпотентно)
  services/yookassaService.js createPayment / getPayment
  services/promo.js       проверка промокодов, расчёт скидки, учёт использований
  services/mailer.js      SMTP-письма, шаблон, токен и заголовки отписки
  services/mailQueue.js   очередь рассылок в MongoDB, лимит и паузы, продолжение после перезапуска
  services/pdfService.js  PDF-отчёт: тёмная обложка, иконки и обложка из backend/assets/pdf; шрифты Unbounded и Golos Text из backend/assets/fonts (OFL), символы, которых в них нет, — из DejaVu
  services/signupBonus.js бесплатные кредиты при регистрации с лимитом по IP
  utils/                  urlGuard (SSRF), safeHttp, limiter, aiJson, logger, email
  bot/                    бот обратной связи в Telegram (отдельный процесс pm2 `aicro-feedback-bot`): feedback.js — логика, texts.js — тексты, feedbackBot.js — запуск (grammY, long polling)
  models/FeedbackLink.js, FeedbackBlock.js  связки «сообщение у Ильи → чат клиента» (только id, удаляются через 90 дней, TTL) и заблокированные
  test/                   node:test
  test/admin-promo.test.js  админка, промокоды, рассылка и отписка
frontend/src/
  api.js                  axios: токен, перехват 401, коды ошибок → тексты, скачивание PDF
  store.js                Pinia: token, user, audits
  routes.js / router.js   маршруты (routes.js общий для браузера и SSR), защита meta.auth, meta.bare — страница со своими шапкой и подвалом (главная, отчёт), вошедшего с /login и /register уводит в кабинет или по ?redirect
  entry-server.js         серверный рендер для пререндера главной
  views/                  NewHome (главная «/»), Login, Register, AuthCallback, Dashboard, AuditResult (отчёт /audit/:id и публичный /r/:token), Pricing, юр. страницы, NotFound
  views/Admin.vue + components/admin/  админка: AdminUsers (пользователи), AdminMail (рассылка), AdminPromos (промокоды)
  views/Unsubscribe.vue   страница отписки от рассылки по кнопке
  components/landing/     ai.css (токены), fonts.css (шрифты), UrlForm, FindingsMarquee, SampleReport (пример отчёта), scrollScene.js (сцена лупы)
  data/sampleReport.json  слепок аудита aicroauditor.com для блока «Пример отчёта» (тексты без правок) и его shareToken
  components/site/        внутренние страницы в стиле главной: SiteHeader, SiteFooter, site.css (карточки .panel, поля, кнопки .btn-off и .btn-quiet), AuthCard (вход и регистрация), DocPage (оферта, политика, реквизиты, контакты)
  metrika.js              цели Яндекс Метрики
  authRedirect.js         возврат после входа (?redirect, для Google — sessionStorage), только свои пути
  utils/                  metricFormat, securityHeaders — копии backend/utils для страницы отчёта
frontend/scripts/prerender.mjs  после vite build рендерит «/» в dist/home.html и добавляет предзагрузку шрифтов
frontend/public/landing/ai/     ИИ-визуалы (AVIF/WebP); исходники PNG вне репозитория: ../ai-cro-auditor-design-src/
  locales/ru.json, en.json  ключи в обоих файлах должны совпадать
deploy/
  check-mongo.js          проверка перед выкладкой: прод-MongoDB поддерживает транзакции (только чтение)
  deploy.sh               выкладка на сервере (git pull → npm ci → тесты → build → pm2 reload → health)
  ecosystem.config.js     pm2: aicro-backend (один экземпляр, fork) и aicro-feedback-bot
  nginx.example.conf      пример, на сервере не применён
  nginx-home.conf         фрагмент location = / → home.html (пререндер главной), с порядком применения; применён на сервере 04.12.2026
  nginx-404.conf          маршруты приложения → index.html (200), остальное → 404; список маршрутов совпадает с routes.js; применён 05.12.2026, admin и unsubscribe — 08.12.2026
  nginx-security-headers.conf  заголовки безопасности (HSTS 30 дней без includeSubDomains, nosniff, SAMEORIGIN, Referrer-Policy), копия серверного сниппета; CSP не включён
```

## Как работает аудит

1. `POST /api/audit/run`: URL нормализуется и проверяется (`utils/urlGuard.js`, запрещены localhost, внутренние сети, метаданные облака и нестандартные порты, DNS не дольше 5 с). Списание кредита и создание Audit (`processing`) идут одной транзакцией MongoDB (`services/credits.js`), ответ 202. Два запуска при одном кредите — проходит один.
2. `auditRunner` параллельно запускает краулер, PageSpeed и проверку безопасности, затем вызывает ИИ. Попытки ИИ (не больше 3): основная, пауза 30 с, основная, пауза 90 с, запасная (`config/ai.js`, `attemptPlan`). Невалидный JSON — тоже попытка, внутренних повторов нет (`maxRetries: 0`). Каждая попытка сразу пишется в `Audit.aiAttempts`. Запрос к ИИ отменяется через AbortController (таймаут вызова или таймаут аудита 20 мин).
3. Сбой браузера — `crawler_failed`, повторяется (2 попытки). Сайт недоступен (DNS, 4xx/5xx, отказ соединения) — `site_unreachable`, сразу failed без повторов.
4. При ошибке аудит переводится в `failed` и кредит возвращается одной транзакцией, ровно один раз (условие и флаг `creditRefunded`), в тот же «карман» (бесплатный остаётся бесплатным).
5. Метка `heartbeatAt` обновляется каждые 30 с. При старте сервера аудиты в `processing` подхватываются заново (если остались попытки ИИ и было меньше 2 перезапусков), иначе failed и возврат. Раз в 5 минут то же для аудитов с меткой старше 2 минут.
6. Фронтенд опрашивает `GET /api/audit/:id` каждые 4 секунды. У failed-аудита в истории кнопка «Повторить» (`POST /api/audit/:id/retry`): новый запуск того же адреса, списывает вернувшийся кредит.
7. Транзакции требуют набор реплик (Atlas — да). Тесты поднимают MongoDB в памяти (`mongodb-memory-server-core`, dev-зависимость).

Коды ошибок (`site_unreachable`, `crawler_failed`, `ai_failed`, `ai_invalid`, `timeout`, `internal`) переводятся на фронтенде через `result.failed.reasons.*`. Коды ошибок API переводятся через `errors.*`.

## Модели ИИ

- В коде нет id моделей, они задаются только в env (`backend/config/ai.js`):
  - `AUDIT_MODEL_MAIN` — платные аудиты (сейчас `claude-sonnet-5.5`), обязательная;
  - `AUDIT_MODEL_FREE` — бесплатный первый аудит (тоже `claude-sonnet-5.5`: бесплатный отчёт — витрина, тонкий отчёт Terra не подходит);
  - `AUDIT_MODEL_FALLBACK` — повтор, если основная вернула ошибку или невалидный JSON (`gpt-6.1-terra`). DeepSeek убран: выдумывал статистику.
- Для каждой роли есть `AUDIT_REASONING_<ROLE>` (передаётся как `reasoning.effort`) `AUDIT_MAX_TOKENS_<ROLE>` и `AUDIT_TIMEOUT_MS_<ROLE>`. У `claude-sonnet-5.5` размышления отключить нельзя, минимум `low`, у terra работает `none`. Таймаут вызова 300 с, общий таймаут аудита 20 мин (три попытки с паузами). Новый промпт (03.12.2026, 6 сайтов): Sonnet 7–9 ₽ и 17–22 с на аудит, ответ до 3 019 токенов; `AUDIT_MAX_TOKENS_*=8000` с запасом; Terra 1,6–2,7 ₽, 10–12 с.
- Промпт и ответ: модель отвечает строгим JSON по схеме (`auditPrompt.REPORT_SCHEMA`, AITunnel принимает `response_format: json_schema`, tool calling для Sonnet не поддерживается). Наша проверка (`utils/reportCheck.js`): лимиты списков, `checkManually` и проблема без `evidence` не бывают «Срочно», проценты и «исследования» без числа в evidence — отказ и повтор с припиской «убери цифры» (это одна из трёх попыток). Оценку скорости ставим сами из PageSpeed, общую оценку считаем по весам (конверсия 35%, UX 25%, скорость 20%, SEO 15%, доступность 5%). Сохраняется в старом формате полей (`executive_summary`, `seo_audit`, `ux_ui_audit`, `technical_audit`, `roadmap`, `forecast`) плюс `schemaVersion: 2`, `scores` (с `conversion`), `evidence`, `checkManually`, `forecast.isEstimate`.
- PageSpeed снимается для десктопа (`Audit.metrics`, показывается в отчёте) и телефона (`Audit.metricsMobile`, уходит в промпт).
- Точные id берутся из `GET https://api.aitunnel.ru/v1/models`. Старый `claude-opus-5-fast` из AITunnel пропал, из-за этого падали аудиты.
- Бесплатный кредит учитывается в `User.freeCreditsLeft` (это часть `credits`) и тратится первым. У аудита поле `tier` (`free`/`paid`), при ошибке кредит возвращается в тот же «карман».
- Каждый вызов ИИ пишется в лог и в `Audit.aiAttempts`: модель, токены вход/выход/размышления, `cost_rub` из ответа AITunnel, время. Клиенту эти поля не отдаются.

## Оплата

- Тарифы описаны в `backend/config/plans.js`: `single` — 999 ₽ за 1 кредит, `monthly` — 2 990 ₽ за 5 кредитов, `pack15` — 6 990 ₽ за 15 кредитов. Ключ `monthly` исторический: это пакет, а не подписка.
- `POST /api/payment/create` создаёт платёж в ЮKassa и запись Payment (`pending`).
- Уведомления принимаются на `/api/payment/webhook/yookassa` и `/webhook/yookassa`. Из тела берётся только id. Платёж перечитывается через API ЮKassa, сверяются статус, сумма и валюта. Кредиты начисляются один раз (атомарная отметка `creditedAt`).
- Чек 54-ФЗ отправляется только при `YOOKASSA_SEND_RECEIPT=true`. В магазине «Чеки от ЮKassa» включены, поэтому на сервере должно стоять `true` (Илья меняет сам).

## Админка, рассылка и промокоды

- **Доступ:** страница `/admin`; API `/api/admin` проверяет JWT и почту из `ADMIN_EMAILS` (без токена — 401, не админ — 403). Поле `isAdmin` в профиле нужно только для показа ссылки. Профиль и список пользователей отдают поля явным списком, без пароля, IP и `googleId`.
- **Пользователи:** таблица с поиском и статистикой аудитов и оплат; CSV в UTF-8 с BOM, разделитель `;`, защита ячеек от формул.
- **Согласие и отписка:** `User.marketingConsent` по умолчанию `false`; включается галочкой при регистрации или переключателем в кабинете (`PATCH /api/auth/consent`). Отписка снимает согласие и ставит `unsubscribedAt`. Ссылка `/unsubscribe?t=` содержит HMAC от `JWT_SECRET`; страница отписывает только по кнопке, GET ничего не меняет. В письмах есть `List-Unsubscribe` и One-Click (`POST /api/mail/unsubscribe?t=`).
- **Рассылка:** `marketing` — только с согласием и без отписки (проверка при постановке и перед каждой отправкой), `service` — всем. Сервер отклоняет служебное письмо со словами про скидки, промокоды и покупку (`service_has_marketing`). Очередь и журнал — `EmailCampaign` и `EmailLog` в MongoDB; пауза `MAIL_DELAY_MS`, лимит `MAIL_DAILY_LIMIT` по отправленным за 24 часа; после перезапуска отправка продолжается. Есть предпросмотр, тестовое письмо администратору и остановка рассылки. SMTP — Яндекс 360, ящик `hello@recomma.ru`; у `recomma.ru` настроены SPF и DKIM, DMARC `p=none`.
- **Промокоды:** скидка 10/20/30 %, срок действия, общий лимит и лимит на пользователя, включение/выключение. Цена — `floor(цена тарифа × (100 − %) / 100)`, целые рубли; та же сумма уходит в ЮKassa, чек и `Payment.amount`. Исходная цена и скидка сохраняются в `Payment.originalAmount`, `promoCode`, `discountPercent`; сумма с фронтенда игнорируется. `POST /api/payment/promo/check` только показывает цену (30 проверок за 15 минут с IP). Использование (`PromoRedemption`, уникальный `paymentId`) засчитывается только в вебхуке после `succeeded`; вебхук сверяет сумму с записью `Payment`, а не с тарифом. При превышении лимита двумя одновременно оплаченными платежами кредиты начисляются, в лог пишется предупреждение.
- **Маршруты и индексация:** `/admin` и `/unsubscribe` добавлены в `deploy/nginx-404.conf` и на сервер (08.12.2026). `robots.txt` закрывает оба адреса, страницы ставят `noindex`.

## Переменные окружения (backend/.env)

Обязательные: `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL`, `AITUNNEL_API_KEY`, `AUDIT_MODEL_MAIN`.
Модели: `AUDIT_MODEL_FREE`, `AUDIT_MODEL_FALLBACK`, `AUDIT_REASONING_MAIN|FREE|FALLBACK`, `AUDIT_MAX_TOKENS_MAIN|FREE|FALLBACK`, `AUDIT_TIMEOUT_MS_MAIN|FREE|FALLBACK`.
Для оплаты и функций: `PUBLIC_URL` (адрес сайта для ссылок «Поделиться»), `YOKASSA_SHOP_ID`, `YOKASSA_SECRET_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_PAGESPEED_API_KEY`, `AITUNNEL_BASE_URL`, `PORT`.
Настройки: `YOOKASSA_SEND_RECEIPT`, `YOOKASSA_VAT_CODE`, `AI_TIMEOUT_MS`, `FREE_CREDITS_ON_SIGNUP`, `FREE_SIGNUPS_PER_IP_PER_DAY`, `CRAWLER_CONCURRENCY`, `AUDIT_RUNS_PER_HOUR`, `AUDIT_JOB_TIMEOUT_MS`, `TRUST_PROXY`.
Админка и рассылка: `ADMIN_EMAILS` (почты через запятую; пусто — админки нет; на проде `govoruxin0@gmail.com`), `SMTP_HOST=smtp.yandex.ru`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER` (ящик `hello@recomma.ru` в Яндекс 360), `SMTP_PASS` (пароль приложения Яндекса с правом «Почта», не пароль от ящика), `MAIL_FROM=AI CRO Auditor <hello@recomma.ru>`; необязательные `MAIL_DAILY_LIMIT=300` (не больше писем за 24 часа) и `MAIL_DELAY_MS=20000` (пауза между письмами). Переход на сервис рассылок с SMTP-доступом — сменой `SMTP_*` и `MAIL_FROM`, без правки кода.
Бот обратной связи: `FEEDBACK_BOT_ENABLED`, `FEEDBACK_BOT_TOKEN` (свой бот от @BotFather, не токен Hermes), `FEEDBACK_ADMIN_CHAT_ID`. Токен вписывает Илья сам. После правки — `pm2 restart aicro-feedback-bot`.
Описание и значения по умолчанию лежат в `backend/.env.example`. Устаревшие и больше не используемые переменные: `OPENAI_API_KEY`, `LEMON_SQUEEZY_*`, `AI_MODEL` (читается как запасной вариант для MAIN), `AI_MAX_TOKENS`.

У фронтенда переменных окружения нет. ID Метрики прописан в `frontend/index.html` и `frontend/src/metrika.js`.

## Яндекс Метрика и Вебмастер

- Подтверждение Яндекс.Вебмастера: `<meta name="yandex-verification">` в `frontend/index.html`. `public/robots.txt` (закрыты кабинет, отчёты /r/ и /audit/; тарифы /pricing открыты гостям с 05.12.2026, «Оплатить» гостя ведёт на /register?redirect=/pricing?plan=…; Clean-param служебных параметров) и `public/sitemap.xml` (только публичные страницы).

- Счётчик 114893595 в `frontend/index.html`. Вебвизор выключен, если страница открыта сразу на `/r/` или `/audit/`; при переходе на отчёт внутри SPA корень отчёта помечен `ym-hide-content` (данные чужих сайтов).
- Цели (`src/metrika.js`, `reachGoal` / `reachGoalOnce` с защитой от повтора через localStorage): `audit_start` (запуск и «Повторить» в кабинете), `audit_done` (владелец увидел готовый отчёт: переход из «в работе» или аудит моложе часа), `register` (почта; Google — по `#new=1`, который бэкенд добавляет для нового аккаунта), `pay_click` (кнопка тарифа или автозапуск по `?plan=`; один раз на намерение: после регистрации гостя повторно не шлётся), `pay_success` (возврат с ЮKassa и последний платёж в истории `succeeded`, один раз на платёж).
- Плашка cookies `components/site/CookieNotice.vue` (ключ `cookie_notice_ok` в localStorage), раздел политики `privacy.analytics`.
- Переходы внутри SPA Метрика сама не считает: хит шлёт `trackPageViews(router)` (main.js), только при смене пути.
- Проверка: открыть сайт с `?_ym_debug=1`, хиты и цели видны в консоли.

## Деплой

Сервер — VPS (Ubuntu 24.04, Node 20), SSH-алиас `hermes`. Проект лежит в `/var/www/aicroauditor`, бэкенд работает под pm2 как `aicro-backend` на порту **5003** (`PORT=5003` в серверном `backend/.env`; локально по умолчанию 5000). nginx (`/etc/nginx/sites-available/aicroauditor`) отдаёт `/var/www/aicroauditor/frontend/dist`, на «/» отдаёт `home.html` и проксирует только `/api/` на `localhost:5003`. `/webhook/` не проксируется, поэтому для ЮKassa нужен адрес `/api/payment/webhook/yookassa`.

На том же сервере работают чужие сервисы, их не трогать: `vpn-api` (pm2), Hermes Agent (user-сервис `hermes-gateway` пользователя `hermes`), прокси Telegram для recomma (`tg-proxy-443.conf`, `tg-proxy-80.conf`). Защита от сбоев DNS (04.12.2026): в `tg-proxy-443.conf` стоит `resolver 127.0.0.53` и `proxy_pass` через переменную, у nginx есть drop-in `nginx.service.d/restart.conf` (`Restart=on-failure`), в `/etc/systemd/resolved.conf` прописано `DNS=1.1.1.1 8.8.8.8`. Копии конфигов лежат в `/root/backups`.

1. Локально: `cd backend && npm test`, `cd frontend && npm run build`, затем закоммитить и запушить.
2. На сервере из корня репозитория, перед выкладкой:
   - запомнить текущий коммит для отката: `git rev-parse HEAD | tee ~/aicro-prev-commit`;
   - снять копию базы (нужен `mongodump` из mongodb-database-tools, проверка: `mongodump --version`): `mkdir -p ~/backups && mongodump --uri="$(grep '^MONGODB_URI=' backend/.env | cut -d= -f2-)" --gzip --out ~/backups/aicro-$(date +%F-%H%M)`. Строка подключения при этом не выводится. Проверить, что в папке есть каталог базы с файлами `*.bson.gz`;
   - забрать код и проверить транзакции: `git pull --ff-only && node deploy/check-mongo.js`. Скрипт только читает (hello и транзакция с одним `findOne`) и должен напечатать «Транзакции: OK». Если нет — не выкладывать: без транзакций не работают списание и возврат кредитов.
3. Выкладка: `bash deploy/deploy.sh`. Сборка фронтенда сама делает пререндер главной (`dist/home.html`). nginx отдаёт его на «/» (фрагмент `deploy/nginx-home.conf` уже применён). Если nginx смотрит не в `frontend/dist`, задайте `WEB_ROOT=/путь`. Скрипт не трогает `.env`, nginx и sudo, в конце проверяет `/api/health`.
4. Откат: `git checkout $(cat ~/aicro-prev-commit) && bash deploy/deploy.sh`. База при откате не меняется; восстановление из копии (`mongorestore --gzip --drop`) — только по команде Ильи.

Puppeteer на Linux требует системные библиотеки Chromium и запускается с `--no-sandbox`.

После первой выкладки этой версии:
- убедиться, что в кабинете ЮKassa указан адрес уведомлений на один из двух путей и включено событие `payment.succeeded` (и `payment.canceled`);
- сделать один тестовый платёж и проверить начисление;
- если nginx не проксирует `/webhook/`, использовать `/api/payment/webhook/yookassa`.

## Правила работы

- Сначала план, правки только после «одобряю». Коммиты раздельные: Backend, Frontend, Deploy, Docs.
- Не выводить и не коммитить `.env` и ключи.
- Без команды Ильи не выкладывать, не менять nginx и `.env` на сервере, не запускать миграции данных.
- Тексты для пользователей: без рекламного тона и без выдуманных цифр, отзывов и кейсов.
- Добавляя ключ в `locales/ru.json`, добавляйте его и в `en.json`.

## Главная, отчёт и визуалы

- Главная `/` — `views/NewHome.vue`. На десктопе при прокрутке лупа приближается и сквозь стекло открывается «Что в отчёте» (`scrollScene.js`, координаты линзы на картинке в начале файла). На телефоне и при `prefers-reduced-motion` сцены, Lenis и GSAP нет.
- CLS: запасные шрифты с метриками Unbounded/Golos (ai.css), `font-display: optional` на главной, `swap` (алиасы «… Swap») на отчёте и ценах, предзагрузка кириллических файлов во всех страницах.
- Отчёт: обложка, оглавление, карточки проблем с приоритетами «Срочно / Важно / Совет». «Поделиться» создаёт `Audit.shareToken`, публичная страница `/r/:token` без входа, ссылку можно отозвать. Адрес ссылки строится из `PUBLIC_URL` (если не задан — из `FRONTEND_URL`). Карточки показывают «На чём основано» (`evidence`) и отметку «проверить вручную». Подоценки берутся из поля `subscores` ответа API, те же числа в PDF.
- ИИ-визуалы сгенерированы 03.12.2026 через AITunnel (gpt-image-2.6-sunburst, вариант 1 — первый экран, вариант 5 — финал), 181,52 ₽. Исходники и промпты: `../ai-cro-auditor-design-src/2026-12-03-ai-visuals`.
- Пример отчёта на главной (`SampleReport`): слепок аудита 6b12f966e7f43e240d445ac0 от 04.12.2026 (аккаунт Ильи) в `src/data/sampleReport.json`, тексты без правок, ссылки на `/r/<shareToken>` и его PDF. Если ссылку отозвать, кнопки в блоке сломаются: сначала обновить слепок. Страницы отчётов ставят `noindex`.

## Известные ограничения

- Очередь Puppeteer и фоновые задачи живут в памяти процесса, поэтому бэкенд должен работать в одном экземпляре. Для масштабирования нужна внешняя очередь (например, BullMQ + Redis).
- Этапы прогресса на странице аудита примерные (считаются по времени), сервер этапы не отдаёт.
- Проверка безопасности пассивная. XSS и SQL-инъекции не ищутся, в отчёте это сказано прямо.
- Аудит смотрит только одну страницу (переданный URL), а не весь сайт.
- Поле `translations` в старых аудитах не используется. Отчёт формируется на языке, выбранном при запуске.
- В старых аудитах (до декабря 2026) оценка безопасности считалась по ошибочной формуле (максимум около 27/100) и может содержать выдуманные метрики PageSpeed. Пересчёт не делался.
- Стоимость аудита зависит от моделей и лимитов в env. Фактическая цена каждого вызова (`cost_rub`) пишется в лог и в `Audit.aiAttempts`.
- Юридические тексты (оферта, политика, реквизиты) не проверялись юристом.
- В `.kimi-code/AGENTS.md` лежат заметки другого ассистента: проект был приостановлен, а авторизация, кредиты и AI-отчёты переиспользованы в SellerPulse.
- Тексты локалей с «@» пишите как `{'@'}`: иначе vue-i18n падает и страница не рисуется (так ломалась /privacy).
