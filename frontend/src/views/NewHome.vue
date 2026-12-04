<template>
  <div class="ai">
    <!-- Сцена: первый экран и «Что в отчёте». На десктопе лупа при прокрутке приближается,
         и сквозь стекло проступает следующий блок (scrollScene.js). Без JS, на телефоне и
         при prefers-reduced-motion — два обычных блока друг за другом. -->
    <div ref="stage" class="stage">
      <div class="stage-inner">
        <section class="hero" aria-labelledby="hero-h">
          <header class="top wrap">
            <router-link to="/" class="logo" aria-label="AI CRO Auditor, на главную">AI CRO Auditor</router-link>
            <nav class="nav" aria-label="Разделы">
              <a href="#report">Что в отчёте</a>
              <a href="#pricing">Цены</a>
              <a href="#faq">Вопросы</a>
            </nav>
            <router-link to="/login" class="login">Войти</router-link>
          </header>

          <div ref="media" class="hero-media">
            <div ref="layer" class="hero-layer">
              <picture>
                <source media="(max-width: 767px)" type="image/avif" :srcset="set('hero-m', [640, 828], 'avif')" sizes="100vw" />
                <source media="(max-width: 767px)" type="image/webp" :srcset="set('hero-m', [640, 828], 'webp')" sizes="100vw" />
                <source type="image/avif" :srcset="set('hero', [768, 1024, 1536], 'avif')" sizes="100vw" />
                <source type="image/webp" :srcset="set('hero', [768, 1024, 1536], 'webp')" sizes="100vw" />
                <img src="/landing/ai/hero-1536.webp" width="1536" height="864" alt="" fetchpriority="high" decoding="async" />
              </picture>
            </div>
            <div ref="glints" class="glints" aria-hidden="true"></div>
          </div>

          <div ref="text" class="hero-text wrap">
            <h1 id="hero-h">Видим, где ваш сайт теряет клиентов</h1>
            <p class="lead">ИИ проверит страницу по конверсии, UX и SEO и даст план: что исправить первым.</p>
            <UrlForm input-id="hero-url" dark />
          </div>
        </section>

        <section id="report" ref="report" class="report" aria-labelledby="report-h">
          <!-- Компактный вид для стекла лупы (только в сцене): все 6 пунктов вписаны в круг с отступом от оправы -->
          <div ref="peek" class="peek" aria-hidden="true">
            <p class="peek-h">Что в отчёте</p>
            <ul>
              <li v-for="f in features" :key="f.title">
                <img :src="`/landing/ai/${f.img}-240.webp`" width="240" height="240" alt="" loading="lazy" decoding="async" />
                <span>{{ f.title }}</span>
              </li>
            </ul>
          </div>
          <div class="report-inner wrap">
            <div class="report-head">
              <h2 id="report-h">Что в отчёте</h2>
              <p>Проверяем одну страницу по ссылке: главную, лендинг или карточку товара.</p>
            </div>
            <ul class="report-grid">
              <li v-for="f in features" :key="f.title">
                <picture class="obj">
                  <source type="image/avif" :srcset="set(f.img, [240, 480], 'avif')" sizes="128px" />
                  <img :src="`/landing/ai/${f.img}-240.webp`" :srcset="set(f.img, [240, 480], 'webp')" sizes="128px" width="240" height="240" alt="" loading="lazy" decoding="async" />
                </picture>
                <div>
                  <h3>{{ f.title }}</h3>
                  <p>{{ f.text }}</p>
                </div>
              </li>
            </ul>
          </div>
        </section>
      </div>
    </div>

    <FindingsMarquee />

    <!-- Пример отчёта -->
    <SampleReport />

    <!-- Как проходит аудит -->
    <section class="steps-sec" aria-labelledby="steps-h">
      <div class="wrap">
        <h2 id="steps-h">Как проходит аудит</h2>
        <ol class="steps">
          <li v-for="(s, i) in steps" :key="s.title">
            <picture class="step-obj">
              <source type="image/avif" :srcset="set(s.img, [240, 480], 'avif')" sizes="180px" />
              <img :src="`/landing/ai/${s.img}-240.webp`" :srcset="set(s.img, [240, 480], 'webp')" sizes="180px" width="240" height="240" alt="" loading="lazy" decoding="async" />
            </picture>
            <span class="step-n" aria-hidden="true">{{ i + 1 }}</span>
            <h3>{{ s.title }}</h3>
            <p>{{ s.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- Сравнение с ручным аудитом -->
    <section class="compare-sec" aria-labelledby="compare-h">
      <div class="wrap compare">
        <div>
          <h2 id="compare-h">Ручной аудит или&nbsp;ИИ</h2>
          <p class="compare-lead">Ручной аудит конверсии у агентств стоит от 3 600 до 90 000 ₽ и занимает несколько дней. Здесь 999 ₽ и несколько минут.</p>
          <p class="caveat">ИИ-аудит не заменяет эксперта, но показывает, с чего начать.</p>
        </div>
        <div>
          <dl class="cmp">
            <div><dt>Агентство</dt><dd><span class="nw">3 600 – 90 000 ₽</span>, несколько дней</dd></div>
            <div class="ours"><dt>AI CRO Auditor</dt><dd><span class="nw">999 ₽</span>, несколько минут</dd></div>
          </dl>
          <p class="sources">
            Цены агентств по открытым прайсам, страницы прочитаны 02.12.2026:
            <template v-for="(s, i) in agencySources" :key="s.url"><a :href="s.url" target="_blank" rel="nofollow noopener noreferrer">{{ s.name }}</a> {{ s.price }}{{ i < agencySources.length - 1 ? ', ' : '.' }}</template>
          </p>
        </div>
      </div>
    </section>

    <!-- Цены -->
    <section id="pricing" class="pricing-sec" aria-labelledby="pricing-h">
      <div class="wrap">
        <div class="sec-head">
          <h2 id="pricing-h">Цены</h2>
          <p>Первый аудит бесплатный. Дальше один кредит на один аудит.</p>
        </div>
        <ul class="plans">
          <li v-for="p in plans" :key="p.title" :class="{ featured: p.featured }">
            <h3>{{ p.title }}<span v-if="p.featured" class="badge">Выгоднее</span></h3>
            <p class="price">{{ p.price }}</p>
            <p class="per">{{ p.per }}</p>
            <p class="plan-text">{{ p.text }}</p>
            <!-- Залогиненного сразу к оплате тарифа, гостя — через регистрацию и обратно (routes.js) -->
            <router-link :to="`/pricing?plan=${p.key}`" :class="['btn', p.featured ? 'btn-coral' : 'btn-line']">Купить</router-link>
          </li>
        </ul>
      </div>
    </section>

    <!-- Вопросы -->
    <section id="faq" class="faq-sec" aria-labelledby="faq-h">
      <div class="wrap faq-grid">
        <div>
          <h2 id="faq-h">Вопросы</h2>
          <p class="faq-mail">Не нашли ответ? Напишите на <a href="mailto:hello@recomma.ru">hello@recomma.ru</a></p>
        </div>
        <div class="faq">
          <div v-for="(q, i) in faq" :key="q.q" :class="['faq-item', { open: openFaq === i }]">
            <h3>
              <button type="button" :id="`faq-b-${i}`" :aria-expanded="openFaq === i" :aria-controls="`faq-p-${i}`" @click="openFaq = openFaq === i ? -1 : i">
                <span>{{ q.q }}</span>
                <span class="plus" aria-hidden="true"></span>
              </button>
            </h3>
            <div :id="`faq-p-${i}`" class="faq-panel" role="region" :aria-labelledby="`faq-b-${i}`">
              <div><p>{{ q.a }}</p></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Финал -->
    <section class="final" aria-labelledby="final-h">
      <picture class="final-media" aria-hidden="true">
        <source type="image/avif" :srcset="set('final', [768, 1024, 1536], 'avif')" sizes="(max-width: 767px) 100vw, 60vw" />
        <img :src="'/landing/ai/final-1024.webp'" :srcset="set('final', [768, 1024, 1536], 'webp')" sizes="(max-width: 767px) 100vw, 60vw" width="1536" height="864" alt="" loading="lazy" decoding="async" />
      </picture>
      <div class="final-inner wrap">
        <h2 id="final-h">Проверьте свою страницу</h2>
        <p class="lead">Вставьте ссылку. Первый отчёт бесплатно.</p>
        <UrlForm input-id="final-url" dark />
      </div>
    </section>

    <footer class="foot">
      <div class="wrap foot-row">
        <span>© 2026 AI CRO Auditor · <a href="mailto:hello@recomma.ru">hello@recomma.ru</a></span>
        <nav aria-label="Документы">
          <router-link to="/offer">Публичная оферта</router-link>
          <router-link to="/privacy">Политика конфиденциальности</router-link>
          <router-link to="/requisites">Реквизиты</router-link>
          <router-link to="/contacts">Контакты</router-link>
        </nav>
      </div>
    </footer>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import '../components/landing/ai.css'
import UrlForm from '../components/landing/UrlForm.vue'
import FindingsMarquee from '../components/landing/FindingsMarquee.vue'
import SampleReport from '../components/landing/SampleReport.vue'

const set = (name, widths, ext) => widths.map(w => `/landing/ai/${name}-${w}.${ext} ${w}w`).join(', ')

const stage = ref(null)
const media = ref(null)
const layer = ref(null)
const glints = ref(null)
const text = ref(null)
const report = ref(null)
const peek = ref(null)
let cleanup = null

onMounted(async () => {
  const { sceneAllowed, setupScene } = await import('../components/landing/scrollScene.js')
  if (!sceneAllowed()) return
  cleanup = await setupScene({ stage: stage.value, media: media.value, layer: layer.value, glints: glints.value, text: text.value, report: report.value, peek: peek.value })
})
onBeforeUnmount(() => cleanup?.())

const openFaq = ref(0)

const features = [
  { img: 'icon-score', title: 'Оценка и главные проблемы', text: 'Оценка из 100 и пять проблем, с которых стоит начать.' },
  { img: 'icon-button', title: 'Конверсия и UX', text: 'Первый экран, кнопки, формы, доверие: что мешает оставить заявку.' },
  { img: 'icon-speed', title: 'Скорость', text: 'PageSpeed и Core Web Vitals: LCP, CLS, INP с нормами Google.' },
  { img: 'icon-seo', title: 'SEO', text: 'Заголовки, мета-теги и структура страницы глазами поисковика.' },
  { img: 'icon-security', title: 'Безопасность', text: 'HTTPS, заголовки безопасности, cookies, политика конфиденциальности.' },
  { img: 'icon-plan', title: 'План и PDF', text: 'Порядок работ по неделям и отчёт в PDF для команды или клиента.' }
]

const steps = [
  { img: 'step-link', title: 'Вставьте ссылку', text: 'Главная, лендинг или карточка товара. Регистрация занимает полминуты.' },
  { img: 'step-scan', title: 'Аудит за несколько минут', text: 'Открываем страницу, замеряем скорость, проверяем безопасность. ИИ разбирает конверсию, UX и SEO.' },
  { img: 'step-report', title: 'Отчёт и план', text: 'Проблемы по приоритетам, что сделать по каждой и PDF, который можно переслать.' }
]

// Цены ручного аудита конверсии у агентств (страницы прочитаны 02.12.2026)
const agencySources = [
  { url: 'https://rookee.ru/vitrina-uslug/seo/audit-konversii/', name: 'rookee.ru', price: '3 600 ₽' },
  { url: 'https://askusers.ru/uslugi/audit-lendinga/', name: 'askusers.ru', price: 'от 8 300 ₽' },
  { url: 'https://iva-consulting.ru/services/site-conversion-audit/', name: 'iva-consulting.ru', price: '35 000 ₽' },
  { url: 'https://vasilihin.ru/uslugi/analitika-i-konversiya/cro/audit-konversii-sajta/', name: 'vasilihin.ru', price: '90 000 ₽' }
]

const plans = [
  { key: 'single', title: '1 аудит', price: '999 ₽', per: '999 ₽ за аудит', text: 'Проверить одну страницу.' },
  { key: 'monthly', title: '5 аудитов', price: '2 990 ₽', per: '598 ₽ за аудит', text: 'Несколько страниц или повторный аудит после правок. Кредиты не сгорают.', featured: true },
  { key: 'pack15', title: '15 аудитов', price: '6 990 ₽', per: '466 ₽ за аудит', text: 'Для агентств и тех, кто ведёт много сайтов. Кредиты не сгорают.' }
]

const faq = [
  { q: 'Что если аудит не прошёл?', a: 'Если модель не ответит, мы сами попробуем ещё раз. Если отчёт так и не получится, кредит вернётся на счёт. Если не открылся сам сайт, в истории будет указана причина.' },
  { q: 'Сколько длится аудит?', a: 'Обычно около минуты, иногда до нескольких минут. Страницу можно закрыть: готовый отчёт появится в истории.' },
  { q: 'Что именно проверяется?', a: 'Одна страница по ссылке: текст и структура, кнопки и формы, скорость по PageSpeed, базовая безопасность. ИИ оценивает конверсию, UX и SEO по этим данным.' },
  { q: 'Чего ИИ-аудит не делает?', a: 'Не смотрит вашу аналитику, не проходит оплату и формы до конца, не проверяет весь сайт. Это первый взгляд, он не заменяет эксперта.' },
  { q: 'Можно отдать отчёт клиенту?', a: 'Да, PDF можно переслать как есть.' },
  { q: 'Сгорают ли кредиты?', a: 'Нет, купленные кредиты остаются на балансе.' },
  { q: 'Как оплатить?', a: 'Через ЮKassa. Чек придёт на почту.' }
]
</script>

<style scoped>
/* ===== Сцена: первый экран ===== */
.hero { position: relative; background: var(--night); color: var(--on-dark); overflow: hidden; display: flex; flex-direction: column; }
/* Автоотступы во flex-колонке сжимают блок по содержимому — растягиваем контейнеры явно */
.hero > .wrap { width: 100%; }
.top { position: relative; z-index: 3; display: flex; align-items: center; gap: 32px; height: 76px; }
.logo { font: 700 16px/1 var(--head); color: var(--white); text-decoration: none; letter-spacing: -0.01em; }
.nav { display: flex; gap: 28px; margin-left: auto; }
.nav a, .login { color: var(--on-dark-2); text-decoration: none; font-size: 16px; }
.nav a:hover, .login:hover { color: var(--white); }
.login { padding: 10px 18px; border-radius: 999px; box-shadow: inset 0 0 0 1.5px rgba(185, 189, 227, 0.45); color: var(--white); }

.hero-media { position: relative; }
.hero-layer, .hero-layer picture, .hero-layer img { display: block; width: 100%; height: 100%; }
.hero-layer img { object-fit: cover; object-position: 70% 50%; }
.glints { position: absolute; inset: 0; pointer-events: none; }

.hero-text { position: relative; z-index: 2; padding-top: 28px; padding-bottom: 40px; }
.hero h1 { font-size: clamp(36px, 4.6vw, 64px); line-height: 1.02; font-weight: 700; letter-spacing: -0.035em; max-width: 11.5ch; color: var(--white); }
.hero .lead { color: var(--on-dark-2); max-width: 27em; margin: 26px 0 34px; }

/* Десктоп: картинка во всю ширину за текстом */
@media (min-width: 768px) {
  .hero { min-height: max(680px, 100svh); }
  .hero-media { position: absolute; inset: 0; z-index: 0; }
  .glints {
    background:
      radial-gradient(180px 180px at 64% 32%, rgba(255, 255, 255, 0.16), transparent 70%),
      radial-gradient(260px 160px at 78% 78%, rgba(255, 90, 60, 0.10), transparent 70%);
  }
  /* Тёмная подложка слева под текстом: текст не спорит со стеклом лупы */
  .hero::after { content: ''; position: absolute; inset: 0; z-index: 1; pointer-events: none; background: linear-gradient(90deg, rgba(11, 13, 26, 0.94) 0%, rgba(11, 13, 26, 0.8) 36%, rgba(11, 13, 26, 0.35) 47%, transparent 58%); }
  .hero-text { margin-top: auto; margin-bottom: auto; padding-top: 0; padding-bottom: 96px; }
  /* Колонка текста заканчивается на ~45% ширины экрана (стекло лупы начинается с ~52%) */
  .hero-text { --col: calc(45vw - max((100vw - var(--wrap)) / 2, 0px) - max(24px, 4vw)); }
  .hero-text > *, .hero .hero-text h1, .hero .hero-text .lead { max-width: var(--col); }
  .hero .hero-text h1 { font-size: clamp(36px, 3.7vw, 56px); }
}
/* Телефон: текст, затем статичная картинка 4:5 */
@media (max-width: 767px) {
  .top { height: 64px; }
  .nav { display: none; }
  .login { margin-left: auto; }
  .hero-media { order: 3; aspect-ratio: 4 / 5; }
  .hero-text { order: 2; padding-top: 16px; padding-bottom: 28px; }
  /* Высота заголовка зарезервирована: при подмене шрифта перенос строк не сдвигает картинку ниже (CLS) */
  .hero h1 { min-height: calc(4 * 1.02em); }
  .hero .lead { font-size: 17px; margin: 18px 0 24px; }
}

/* ===== «Что в отчёте» ===== */
.report { position: relative; background: radial-gradient(120% 90% at 70% 0%, #1b1d7a 0%, var(--night) 62%); color: var(--on-dark); padding: clamp(64px, 9vw, 120px) 0; }
.report-head { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 32px; align-items: end; margin-bottom: 48px; }
.report-head p { color: var(--on-dark-2); max-width: 30em; }
.report-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 36px 40px; }
.report-grid li { display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 18px; align-items: center; }
.obj img { width: 112px; height: 112px; object-fit: contain; display: block; }
.report-grid h3 { color: var(--white); margin-bottom: 6px; }
.report-grid p { color: var(--on-dark-2); font-size: 16px; }

/* Режим сцены (десктоп, включает scrollScene.js): блок лежит поверх первого экрана и открывается кругом */
.stage.zoom .stage-inner { position: relative; height: 100svh; overflow: hidden; }
.stage.zoom .hero { height: 100%; min-height: 0; }
/* Сетка прижата к низу закреплённого экрана: после сцены сразу бегущая строка, без тёмной пустой полосы */
.stage.zoom .report { position: absolute; inset: 0; z-index: 5; display: flex; align-items: center; padding: 76px 0 0; will-change: clip-path; }
.stage.zoom .report-inner { width: 100%; transform-origin: 50% 50%; }
.stage.zoom .report-head { margin-bottom: 36px; }
.peek { display: none; }
/* Компактный вид в стекле: размер и место задаёт scrollScene.js (--peek-w) */
.stage.zoom .peek { display: block; position: absolute; left: 0; top: 0; z-index: 2; width: var(--peek-w, 480px); font-size: calc(var(--peek-w, 480px) / 26); pointer-events: none; }
.peek-h { font: 700 1.5em/1.1 var(--head); color: var(--white); letter-spacing: -0.02em; margin: 0 0 0.9em; text-align: center; }
.peek ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.8em 1.1em; }
.peek li { display: flex; align-items: center; gap: 0.6em; color: var(--white); font-weight: 600; line-height: 1.2; }
.peek img { width: 2.6em; height: 2.6em; object-fit: contain; flex: none; }
/* Шапка над сценой: тёмное стекло во всю ширину, чтобы меню читалось поверх оправы и блока */
.stage.zoom .top { z-index: 7; }
.stage.zoom .top::before { content: ''; position: absolute; top: 0; bottom: 0; left: calc(50% - 50vw); right: calc(50% - 50vw); z-index: -1; background: rgba(11, 13, 26, 0.72); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); box-shadow: 0 1px 0 rgba(185, 189, 227, 0.14); }

@media (max-width: 1023px) {
  .report-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .report-head { grid-template-columns: 1fr; gap: 12px; }
}
@media (max-width: 640px) {
  .report-grid { grid-template-columns: 1fr; gap: 26px; }
  .report-grid li { grid-template-columns: 88px minmax(0, 1fr); }
  .obj img { width: 88px; height: 88px; }
}

/* ===== Как проходит аудит ===== */
.steps-sec { background: var(--mist); padding: clamp(64px, 9vw, 120px) 0; }
.steps-sec h2 { margin-bottom: 48px; }
.steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px; position: relative; }
.steps::before { content: ''; position: absolute; top: 90px; left: 12%; right: 12%; height: 1.5px; background: linear-gradient(90deg, transparent, var(--ultra) 15%, var(--ultra) 85%, transparent); opacity: 0.35; }
.steps li { position: relative; }
.step-obj img { width: 180px; height: 180px; object-fit: contain; display: block; position: relative; }
.step-n { display: block; font: 700 15px/1 var(--head); color: var(--ultra); margin: 18px 0 10px; }
.steps h3 { margin-bottom: 8px; }
.steps p { color: var(--ink-2); font-size: 16px; max-width: 30ch; }
@media (max-width: 860px) {
  .steps { grid-template-columns: 1fr; gap: 28px; }
  .steps::before { display: none; }
  .steps li { display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 0 20px; align-items: start; }
  .step-obj { grid-row: span 3; }
  .step-obj img { width: 120px; height: 120px; }
  .step-n { margin-top: 8px; }
}

/* ===== Сравнение ===== */
.compare-sec { padding: clamp(56px, 7vw, 96px) 0 0; }
.compare { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 48px; align-items: start; }
.compare-lead { font-size: 19px; color: var(--ink-2); margin-top: 18px; max-width: 34ch; }
.caveat { margin-top: 16px; padding-left: 14px; border-left: 3px solid var(--ultra); color: var(--ink); max-width: 40ch; }
.cmp { margin: 0; display: grid; gap: 10px; }
.cmp > div { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 16px; align-items: baseline; padding: 18px 22px; border-radius: 18px; box-shadow: inset 0 0 0 1.5px var(--line); }
.cmp dt { color: var(--muted); font-size: 15px; }
.cmp dd { margin: 0; font: 500 20px/1.3 var(--head); letter-spacing: -0.01em; }
.cmp .ours { background: var(--night); box-shadow: none; }
.cmp .ours dt { color: var(--on-dark-2); }
.cmp .ours dd { color: var(--white); }
.nw { white-space: nowrap; }
.sources { margin-top: 14px; font-size: 14px; color: var(--muted); }
.sources a { color: var(--ultra); }
@media (max-width: 860px) {
  .compare { grid-template-columns: 1fr; gap: 24px; }
  .cmp > div { grid-template-columns: 1fr; gap: 4px; }
}

/* ===== Цены ===== */
.pricing-sec { padding: clamp(64px, 9vw, 120px) 0; }
.sec-head { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 32px; align-items: end; margin-bottom: 40px; }
.sec-head p { color: var(--ink-2); }
.plans { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-radius: 28px; box-shadow: inset 0 0 0 1.5px var(--line); }
.plans li { padding: 36px 32px; display: flex; flex-direction: column; }
.plans li + li { border-left: 1.5px solid var(--line); }
.price { font: 700 clamp(36px, 4vw, 52px)/1 var(--head); letter-spacing: -0.03em; margin-top: 18px; }
.per { color: var(--ultra); font-weight: 600; font-size: 15px; margin-top: 10px; }
.plan-text { color: var(--ink-2); font-size: 16px; margin: 16px 0 28px; }
.plans .btn { margin-top: auto; align-self: flex-start; }
/* Пакет «5 аудитов»: акцентная рамка, залитая кнопка и пометка «Выгоднее» */
.plans li.featured { position: relative; z-index: 1; margin: -10px 0; padding-top: 46px; padding-bottom: 46px; border-radius: 28px; background: #f4f5ff; box-shadow: inset 0 0 0 2px var(--ultra), 0 24px 48px rgba(47, 47, 228, 0.12); }
.plans li.featured + li, .plans li + li.featured { border-left-color: transparent; }
.badge { display: inline-block; margin-left: 12px; padding: 3px 10px; border-radius: 999px; background: var(--ultra); color: var(--white); font: 600 13px/1.4 var(--text); vertical-align: middle; }
@media (max-width: 860px) {
  .sec-head { grid-template-columns: 1fr; gap: 12px; }
  .plans { grid-template-columns: 1fr; }
  .plans li + li { border-left: 0; border-top: 1.5px solid var(--line); }
  .plans li.featured { margin: 0; }
  .plans li.featured + li, .plans li + li.featured { border-top-color: transparent; }
}

/* ===== Вопросы ===== */
.faq-sec { background: var(--mist); padding: clamp(64px, 9vw, 120px) 0; }
.faq-grid { display: grid; grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.3fr); gap: 40px; align-items: start; }
.faq { border-top: 1.5px solid var(--line); }
.faq-item { border-bottom: 1.5px solid var(--line); }
.faq-item h3 { font: 600 18px/1.4 var(--text); letter-spacing: 0; }
.faq-item button { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 20px; padding: 22px 0; background: none; border: 0; cursor: pointer; text-align: left; font: inherit; color: var(--ink); }
.plus { position: relative; width: 18px; height: 18px; flex: none; }
.plus::before, .plus::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 2px; margin-top: -1px; background: var(--ultra); transition: transform .25s; }
.plus::after { transform: rotate(90deg); }
.open .plus::after { transform: rotate(0deg); }
.faq-panel { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .3s ease; }
.open .faq-panel { grid-template-rows: 1fr; }
.faq-panel > div { overflow: hidden; }
.faq-panel p { padding-bottom: 22px; color: var(--ink-2); max-width: 60ch; }
.faq-mail { margin-top: 16px; color: var(--ink-2); }
.faq-mail a { color: var(--ink); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; overflow-wrap: anywhere; }
@media (max-width: 860px) { .faq-grid { grid-template-columns: 1fr; gap: 20px; } }

/* ===== Финал ===== */
.final { position: relative; background: var(--night); color: var(--on-dark); overflow: hidden; padding: clamp(80px, 11vw, 150px) 0; }
.final-media { position: absolute; inset: 0 0 0 auto; width: 62%; }
.final-media img { width: 100%; height: 100%; object-fit: cover; object-position: 60% 50%; display: block; }
.final::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, var(--night) 36%, rgba(11, 13, 26, 0.6) 55%, transparent 80%); }
.final-inner { position: relative; z-index: 1; }
.final h2 { font-size: clamp(32px, 4.4vw, 60px); line-height: 1.05; letter-spacing: -0.03em; max-width: 12ch; color: var(--white); }
.final .lead { color: var(--on-dark-2); margin: 20px 0 30px; }
@media (max-width: 767px) {
  .final { padding-top: 0; }
  .final-media { position: relative; width: 100%; aspect-ratio: 16 / 9; display: block; margin-bottom: 8px; }
  .final::after { background: linear-gradient(180deg, transparent 0%, transparent 30%, var(--night) 52%); }
}

/* ===== Подвал ===== */
.foot { padding: 28px 0; font-size: 15px; color: var(--muted); }
.foot-row { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.foot nav { display: flex; gap: 22px; flex-wrap: wrap; }
.foot a { color: var(--ink-2); text-decoration: none; }
.foot a:hover { color: var(--ink); text-decoration: underline; }

/* Секции ниже первого экрана не раскладываются, пока до них не дошла прокрутка */
.steps-sec, .compare-sec, .pricing-sec, .faq-sec, .final { content-visibility: auto; contain-intrinsic-size: auto 900px; }
</style>
