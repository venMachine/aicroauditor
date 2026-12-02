<template>
  <div class="lp">
    <!-- Шапка -->
    <header class="lp-header">
      <div class="wrap header-row">
        <router-link to="/new" class="logo" aria-label="AI CRO Auditor, на главную">
          <span class="logo-mark" aria-hidden="true"><ScanSearch :size="18" :stroke-width="2.2" /></span>
          <span>AI CRO Auditor</span>
        </router-link>
        <nav class="header-nav" aria-label="Разделы">
          <a href="#sample">Пример отчёта</a>
          <a href="#pricing">Тарифы</a>
          <a href="#faq">Вопросы</a>
        </nav>
        <div class="header-actions">
          <router-link to="/login" class="btn btn-sm btn-outline-light">Войти</router-link>
          <a href="#top" class="btn btn-sm btn-glow hide-sm">Проверить бесплатно</a>
        </div>
      </div>
    </header>

    <main>
      <!-- Первый экран -->
      <section id="top" class="hero dark">
        <span class="glow glow-hero" aria-hidden="true"></span>
        <div class="wrap hero-grid">
          <div class="hero-text">
            <h1>
              Найдём, где <span class="nw">ваш сайт</span>
              <span class="hl">теряет заявки<svg class="hl-line" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true">
                <defs><linearGradient id="hl-grad" x1="0" x2="1"><stop offset="0" stop-color="#818cf8" /><stop offset="1" stop-color="#c084fc" /></linearGradient></defs>
                <path d="M3 17 C 70 7, 160 5, 297 12" pathLength="1" /></svg></span>
            </h1>
            <p class="lead">ИИ проверит страницу по конверсии, UX и SEO и даст план: что исправить первым.</p>
            <UrlForm input-id="hero-url" dark typing />
          </div>
          <div class="hero-visual">
            <HeroReport class="tilt" />
          </div>
        </div>
      </section>

      <!-- Пример отчёта -->
      <section id="sample" class="section alt">
        <div class="wrap">
          <div class="section-head" v-reveal>
            <h2>Пример отчёта</h2>
            <p>Аудит aicroauditor.com от {{ report.date }}, до редизайна. Метки на скриншоте показывают, где проблема. По этому отчёту мы и переделали главную.</p>
          </div>
          <SampleReport v-reveal />
          <div class="pdf" v-reveal>
            <div class="pdf-pages" aria-hidden="true">
              <div class="page">
                <div class="pg-brand">AI CRO Auditor</div>
                <div class="pg-title">Аудит сайта</div>
                <div class="pg-domain">{{ report.domain }}</div>
                <div class="pg-date">{{ report.date }}</div>
                <div class="pg-ring"><ScoreRing :value="report.score" :size="64" :stroke="5" /></div>
              </div>
              <div class="page">
                <div class="pg-h">Главные проблемы</div>
                <div v-for="(i, idx) in report.issues" :key="idx" :class="['pg-item', 'edge-' + i.priority]">
                  <span class="pg-line w80"></span><span class="pg-line w60"></span>
                </div>
              </div>
              <div class="page">
                <div class="pg-h">План работ</div>
                <div v-for="n in 4" :key="n" class="pg-week">
                  <span class="pg-week-n">Неделя {{ n }}</span>
                  <span class="pg-line w70"></span><span class="pg-line w50"></span>
                </div>
              </div>
            </div>
            <div class="pdf-text">
              <p class="pdf-caption"><FileText :size="18" aria-hidden="true" /> Тот же отчёт в PDF</p>
              <p class="muted">Обложка с доменом и датой, затем проблемы по приоритетам и план работ. Можно отправить команде или клиенту.</p>
            </div>
          </div>
        </div>
      </section>

      <!-- Что внутри -->
      <section class="section">
        <div class="wrap">
          <div class="section-head" v-reveal>
            <h2>Что внутри отчёта</h2>
            <p>Проверяется одна страница по ссылке: главная, лендинг или карточка товара.</p>
          </div>
          <ul class="features">
            <li v-for="(f, idx) in features" :key="f.title" class="card lift" v-reveal="idx">
              <span class="icon-box" aria-hidden="true"><component :is="f.icon" :size="20" :stroke-width="1.8" /></span>
              <h3>{{ f.title }}</h3>
              <p>{{ f.text }}</p>
            </li>
          </ul>
        </div>
      </section>

      <!-- Как это работает -->
      <section class="section alt">
        <div class="wrap">
          <div class="section-head" v-reveal><h2>Как это работает</h2></div>
          <ol class="steps" v-reveal>
            <li v-for="(s, idx) in steps" :key="s.title" :style="{ '--i': idx }">
              <span class="step-circle" aria-hidden="true"><component :is="s.icon" :size="22" :stroke-width="1.8" /></span>
              <span class="step-n">Шаг {{ idx + 1 }}</span>
              <h3>{{ s.title }}</h3>
              <p>{{ s.text }}</p>
            </li>
          </ol>
        </div>
      </section>

      <!-- Кому подходит -->
      <section class="section">
        <div class="wrap">
          <div class="section-head" v-reveal><h2>Кому подходит</h2></div>
          <ul class="audience">
            <li v-for="(a, idx) in audience" :key="a.title" class="card lift" v-reveal="idx">
              <span class="icon-box" aria-hidden="true"><component :is="a.icon" :size="20" :stroke-width="1.8" /></span>
              <h3>{{ a.title }}</h3>
              <p>{{ a.text }}</p>
            </li>
          </ul>
        </div>
      </section>

      <!-- Сравнение с ручным аудитом -->
      <section class="section alt">
        <div class="wrap compare-grid">
          <div v-reveal>
            <h2>Ручной аудит или ИИ</h2>
            <p class="lead-sm">Ручной аудит конверсии у агентств стоит от 3 600 до 90 000 ₽ и занимает несколько дней. Здесь 999 ₽ и несколько минут.</p>
            <p class="caveat">ИИ-аудит не заменяет эксперта, но показывает, с чего начать.</p>
          </div>
          <div class="card compare" ref="compareEl" v-reveal="1">
            <div class="cmp-row cmp-head"><span></span><span>Агентство</span><span>AI CRO Auditor</span></div>
            <div class="cmp-row">
              <span>Цена</span>
              <span class="big"><span class="nw">{{ fmt(cMin.value.value) }}</span>–<span class="nw">{{ fmt(cMax.value.value) }} ₽</span></span>
              <strong class="big accent nw">{{ fmt(cOur.value.value) }} ₽</strong>
            </div>
            <div class="cmp-row"><span>Срок</span><span>несколько дней</span><strong>несколько минут</strong></div>
            <div class="cmp-row"><span>Глубина</span><span>эксперт смотрит весь сайт, аналитику, интервью</span><strong>одна страница по открытым данным</strong></div>
            <div class="cmp-src">
              <p class="muted small">Цены агентств по открытым прайсам, страницы прочитаны 02.12.2026:</p>
              <ul>
                <li v-for="s in agencySources" :key="s.url"><a :href="s.url" target="_blank" rel="nofollow noopener noreferrer">{{ s.name }}</a>: {{ s.price }}</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <!-- Тарифы -->
      <section id="pricing" class="section">
        <div class="wrap">
          <div class="section-head" v-reveal>
            <h2>Тарифы</h2>
            <p>Первый аудит бесплатный. Дальше аудиты покупаются кредитами: один кредит на одну проверку.</p>
          </div>
          <ul class="plans">
            <li v-for="(p, idx) in plans" :key="p.title" :class="['card plan lift', { featured: p.featured }]" v-reveal="idx">
              <span v-if="p.featured" class="plan-badge">Выгоднее</span>
              <h3>{{ p.title }}</h3>
              <p class="price">{{ p.price }}</p>
              <p class="per">{{ p.per }}</p>
              <p class="plan-text">{{ p.text }}</p>
              <ul class="plan-list">
                <li><Check :size="16" aria-hidden="true" /> Полный отчёт и PDF</li>
                <li v-if="p.pack"><Check :size="16" aria-hidden="true" /> Кредиты не сгорают</li>
              </ul>
              <router-link to="/register" :class="['btn plan-btn', p.featured ? 'btn-glow' : 'btn-ghost']">Купить</router-link>
            </li>
          </ul>
        </div>
      </section>

      <!-- Вопросы -->
      <section id="faq" class="section alt">
        <div class="wrap faq-grid">
          <h2 v-reveal>Вопросы</h2>
          <div class="faq" v-reveal="1">
            <div v-for="(q, idx) in faq" :key="q.q" :class="['faq-item', { open: openFaq === idx }]">
              <h3 class="faq-h">
                <button type="button" :id="`faq-btn-${idx}`" :aria-expanded="openFaq === idx" :aria-controls="`faq-panel-${idx}`" @click="openFaq = openFaq === idx ? -1 : idx">
                  <span>{{ q.q }}</span><ChevronDown class="chev" :size="18" aria-hidden="true" />
                </button>
              </h3>
              <div class="faq-panel" :id="`faq-panel-${idx}`" role="region" :aria-labelledby="`faq-btn-${idx}`">
                <div class="faq-inner"><p>{{ q.a }}</p></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Финальный призыв -->
      <section class="final dark">
        <span class="glow glow-final" aria-hidden="true"></span>
        <div class="wrap final-inner" v-reveal>
          <h2>Проверьте свою страницу</h2>
          <p class="lead-sm">Вставьте ссылку. Первый отчёт бесплатно.</p>
          <UrlForm input-id="final-url" dark />
        </div>
      </section>
    </main>

    <footer class="lp-footer">
      <div class="wrap footer-row">
        <span>© 2026 AI CRO Auditor</span>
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
import { ref } from 'vue'
import '../components/landing/landing.css'
import {
  ScanSearch, ChevronDown, FileText, Check, ListChecks, Gauge, MousePointerClick, Search, ShieldCheck,
  ClipboardList, Link2, Sparkles, FileCheck2, Store, Megaphone, Briefcase
} from 'lucide-vue-next'
import ScoreRing from '../components/landing/ScoreRing.vue'
import UrlForm from '../components/landing/UrlForm.vue'
import HeroReport from '../components/landing/HeroReport.vue'
import SampleReport from '../components/landing/SampleReport.vue'
import { sampleReport as report, agencySources } from '../components/landing/sample.js'
import { vReveal, useCountUp, onVisible, formatNum as fmt } from '../components/landing/motion'

// Счётчики в сравнении запускаются, когда блок появился на экране
const compareEl = ref(null)
const cMin = useCountUp(3600)
const cMax = useCountUp(90000)
const cOur = useCountUp(999)
onVisible(compareEl, () => { cMin.start(150); cMax.start(150); cOur.start(150) })

const openFaq = ref(-1)

const features = [
  { icon: ListChecks, title: 'Оценка и главные проблемы', text: 'Общая оценка из 100 и пять проблем, с которых стоит начать.' },
  { icon: Gauge, title: 'Скорость', text: 'Замер PageSpeed и Core Web Vitals: LCP, CLS, INP с нормами Google.' },
  { icon: MousePointerClick, title: 'UX и конверсия', text: 'Первый экран, кнопки, формы, доверие: что мешает оставить заявку.' },
  { icon: Search, title: 'SEO', text: 'Заголовки, мета-теги, структура страницы и что из этого видит поисковик.' },
  { icon: ShieldCheck, title: 'Безопасность', text: 'HTTPS, заголовки безопасности, cookies, политика конфиденциальности.' },
  { icon: ClipboardList, title: 'План и PDF', text: 'Порядок работ по неделям и отчёт в PDF для команды или клиента.' }
]

const steps = [
  { icon: Link2, title: 'Вставьте ссылку', text: 'Главная, лендинг или карточка товара. Регистрация занимает полминуты.' },
  { icon: Sparkles, title: 'Анализ за несколько минут', text: 'Открываем страницу, замеряем скорость в PageSpeed, проверяем безопасность. ИИ разбирает конверсию, UX и SEO.' },
  { icon: FileCheck2, title: 'Отчёт и план', text: 'Проблемы по приоритетам, что сделать по каждой и PDF, который можно переслать.' }
]

const audience = [
  { icon: Store, title: 'Владельцу бизнеса', text: 'Сайт есть, заявок мало, агентство пока дорого. Отчёт покажет, что поправить в первую очередь.' },
  { icon: Megaphone, title: 'Маркетологу', text: 'Проверить посадочную страницу перед запуском рекламы: оффер, кнопки, форма, скорость.' },
  { icon: Briefcase, title: 'Агентству и фрилансеру', text: 'Первичный аудит для нового клиента за несколько минут. PDF можно отдать клиенту.' }
]

const plans = [
  { title: '1 аудит', price: '999 ₽', per: '999 ₽ за аудит', text: 'Проверить одну страницу.' },
  { title: '5 аудитов', price: '2 990 ₽', per: '598 ₽ за аудит', text: 'Несколько страниц или повторная проверка после правок.', pack: true, featured: true },
  { title: '15 аудитов', price: '6 990 ₽', per: '466 ₽ за аудит', text: 'Для агентств и тех, кто ведёт много сайтов.', pack: true }
]

const faq = [
  { q: 'Сколько длится аудит?', a: 'Обычно от 3 до 7 минут. Страницу можно закрыть: готовый отчёт появится в истории.' },
  { q: 'Что если аудит не прошёл?', a: 'Кредит вернётся автоматически, а мы сами повторим попытку. Если сайт не открывается, причина будет видна в отчёте.' },
  { q: 'Что именно проверяется?', a: 'Одна страница по ссылке: текст и структура, кнопки и формы, скорость по PageSpeed, базовая безопасность. ИИ оценивает конверсию, UX и SEO по этим данным.' },
  { q: 'Чего ИИ-аудит не делает?', a: 'Не смотрит вашу аналитику, не проходит оплату и формы до конца, не проверяет весь сайт. Это первый взгляд, а не замена эксперту.' },
  { q: 'Можно отдать отчёт клиенту?', a: 'Да, PDF можно переслать как есть.' },
  { q: 'Сгорают ли кредиты?', a: 'Нет, купленные кредиты остаются на балансе.' },
  { q: 'Как оплатить?', a: 'Через ЮKassa. Чек придёт на почту.' }
]
</script>

<style scoped>
/* Шапка — тёмная, в тон первому экрану */
.lp-header { position: sticky; top: 0; z-index: 30; background: #0b1020; border-bottom: 1px solid rgba(148, 163, 184, 0.16); }
.header-row { display: flex; align-items: center; gap: 24px; height: 64px; }
.logo { display: inline-flex; align-items: center; gap: 10px; font: 700 17px/1 var(--font-head); color: #f8fafc; text-decoration: none; letter-spacing: -0.01em; }
.logo-mark { width: 30px; height: 30px; border-radius: 7px; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #fff; display: grid; place-items: center; }
.header-nav { display: flex; gap: 28px; margin-left: auto; }
.header-nav a { color: #cbd5e1; text-decoration: none; font-size: 15px; }
.header-nav a:hover { color: #fff; }
.header-actions { display: flex; gap: 10px; margin-left: 12px; }
.btn-sm { height: 40px; padding: 0 16px; font-size: 15px; }
.btn-outline-light { background: transparent; color: #f8fafc; border: 1px solid rgba(203, 213, 225, 0.35); }
.btn-outline-light:hover { border-color: #e2e8f0; }

/* Первый экран */
.hero { padding: clamp(48px, 7vw, 96px) 0 clamp(64px, 8vw, 112px); }
.glow-hero { width: 760px; height: 760px; right: -120px; top: 50%; transform: translateY(-50%); }
.hero-grid { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr); gap: clamp(32px, 5vw, 64px); align-items: center; }
.hero h1 { font-size: clamp(34px, 4.2vw, 54px); }
.hl { position: relative; display: inline-block; white-space: nowrap; }
.hl-line { position: absolute; left: -2%; bottom: -0.18em; width: 104%; height: 0.42em; overflow: visible; transform: scaleX(0); transform-origin: left center; animation: draw 0.9s cubic-bezier(.6, 0, .3, 1) 0.4s forwards; }
.hl-line path { fill: none; stroke: url(#hl-grad); stroke-width: 5; stroke-linecap: round; vector-effect: non-scaling-stroke; }
@keyframes draw { to { transform: scaleX(1); } }
.lead { font-size: 19px; color: var(--d-ink-2); margin: 22px 0 30px; max-width: 540px; }
.hero-visual { perspective: 1600px; }
.tilt { transform: rotateY(-9deg) rotateX(4deg); transform-origin: 60% 50%; transition: transform .6s cubic-bezier(.2, .7, .2, 1); }
.hero-visual:hover .tilt { transform: rotateY(-3deg) rotateX(1deg); }

/* Пример отчёта и PDF */
.pdf { display: grid; grid-template-columns: minmax(0, 360px) minmax(0, 1fr); gap: 28px; align-items: center; margin-top: 40px; padding-top: 32px; border-top: 1px solid var(--line); }
.pdf-pages { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.page { aspect-ratio: 210 / 297; background: #fff; border: 1px solid var(--line); border-radius: 4px; padding: 10px 8px; display: flex; flex-direction: column; gap: 5px; overflow: hidden; box-shadow: 0 6px 18px rgba(15, 23, 42, 0.06); }
.pg-brand { font-size: 6px; color: var(--accent); font-weight: 700; }
.pg-title { font: 700 11px/1.1 var(--font-head); margin-top: 18px; }
.pg-domain { font-size: 7px; color: var(--ink-2); }
.pg-date { font-size: 6px; color: var(--muted); }
.pg-ring { margin-top: auto; align-self: center; transform: scale(0.75); transform-origin: bottom center; }
.pg-ring :deep(.ring-value) { font-size: 16px; }
.pg-ring :deep(.ring-max) { display: none; }
.pg-h { font: 600 8px/1.2 var(--font-head); margin-bottom: 4px; }
.pg-item { padding-left: 4px; display: grid; gap: 2px; margin-bottom: 4px; }
.pg-week { display: grid; gap: 2px; margin-bottom: 6px; }
.pg-week-n { font-size: 6px; color: var(--muted); }
.pg-line { height: 3px; border-radius: 2px; background: var(--line); }
.w80 { width: 80%; } .w70 { width: 70%; } .w60 { width: 60%; } .w50 { width: 50%; }
.pdf-caption { display: flex; align-items: center; gap: 8px; font: 600 18px/1.3 var(--font-head); margin-bottom: 6px; }
.small { font-size: 13px; }

/* Карточки с иконками */
.features { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.features li, .audience li { padding: 26px 24px; }
.icon-box { width: 40px; height: 40px; border-radius: 10px; background: var(--accent-soft); color: var(--accent); display: grid; place-items: center; }
.features h3, .audience h3 { margin: 16px 0 6px; }
.features p, .audience p, .steps p { color: var(--ink-2); font-size: 15px; }
.audience { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }

/* Шаги в кругах, соединены линией, которая прорисовывается при появлении */
.steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px; position: relative; }
.steps.reveal { opacity: 1; transform: none; }
.steps::before { content: ''; position: absolute; top: 28px; left: 28px; right: calc(33.333% - 28px); height: 2px; background: linear-gradient(90deg, #4f46e5, #7c3aed); transform: scaleX(0); transform-origin: left; transition: transform 1.2s cubic-bezier(.6, 0, .3, 1) .2s; }
.steps.is-in::before { transform: scaleX(1); }
.steps li { position: relative; opacity: 0; transform: translateY(14px); transition: opacity .5s, transform .5s; transition-delay: calc(var(--i) * 0.35s); }
.steps.is-in li { opacity: 1; transform: none; }
.step-circle { position: relative; z-index: 1; width: 56px; height: 56px; border-radius: 50%; background: #fff; border: 2px solid #c7d2fe; color: var(--accent); display: grid; place-items: center; }
.step-n { display: block; margin-top: 16px; font-size: 13px; color: var(--muted); }
.steps h3 { margin: 4px 0 6px; }

/* Сравнение */
.compare-grid { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); gap: clamp(32px, 5vw, 64px); align-items: center; }
.lead-sm { font-size: 18px; color: var(--ink-2); margin-top: 16px; }
.caveat { margin-top: 16px; padding-left: 14px; border-left: 3px solid var(--accent); color: var(--ink); }
.compare { padding: 8px 22px 18px; }
.cmp-row { display: grid; grid-template-columns: 90px minmax(0, 1fr) minmax(0, 1fr); gap: 16px; padding: 14px 0; border-bottom: 1px solid var(--line); font-size: 15px; color: var(--ink-2); align-items: baseline; }
.cmp-row strong { color: var(--ink); font-weight: 600; }
.cmp-head { font-size: 13px; color: var(--muted); font-weight: 600; }
.big { font: 600 20px/1.2 var(--font-head); color: var(--ink); font-variant-numeric: tabular-nums; }
.accent { color: var(--accent-ink); }
.nw { white-space: nowrap; }
.cmp-src { margin-top: 12px; }
.cmp-src ul { margin: 6px 0 0; padding-left: 18px; font-size: 13px; color: var(--muted); columns: 2; column-gap: 20px; }
.cmp-src li { break-inside: avoid; margin-bottom: 2px; }

/* Тарифы */
.plans { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; align-items: stretch; }
.plan { position: relative; padding: 28px 24px; display: flex; flex-direction: column; }
.plan.featured { border: 2px solid var(--accent); background: linear-gradient(180deg, #eef2ff 0%, #ffffff 55%); }
.plan-badge { position: absolute; top: -12px; left: 24px; padding: 3px 10px; border-radius: 999px; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: #fff; font-size: 12px; font-weight: 600; }
.price { font: 700 36px/1.1 var(--font-head); letter-spacing: -0.02em; margin-top: 14px; }
.per { color: var(--muted); font-size: 14px; margin-top: 4px; }
.plan-text { color: var(--ink-2); margin-top: 16px; font-size: 15px; }
.plan-list { list-style: none; margin: 16px 0 24px; padding: 0; display: grid; gap: 8px; font-size: 15px; }
.plan-list li { display: flex; align-items: center; gap: 8px; }
.plan-list svg { color: #047857; flex: none; }
.plan-btn { margin-top: auto; }

/* Вопросы: плавное раскрытие */
.faq-grid { display: grid; grid-template-columns: minmax(0, 0.6fr) minmax(0, 1.4fr); gap: 40px; align-items: start; }
.faq { border-top: 1px solid var(--line); }
.faq-item { border-bottom: 1px solid var(--line); }
.faq-h { margin: 0; font-size: inherit; letter-spacing: 0; }
.faq-h button { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 18px 0; background: none; border: 0; cursor: pointer; text-align: left; font: 600 17px/1.4 var(--font-text); color: var(--ink); }
.chev { color: var(--muted); transition: transform .3s; flex: none; }
.faq-item.open .chev { transform: rotate(180deg); }
.faq-panel { display: grid; grid-template-rows: 0fr; transition: grid-template-rows .3s ease; }
.faq-item.open .faq-panel { grid-template-rows: 1fr; }
.faq-inner { overflow: hidden; }
.faq-inner p { padding: 0 0 18px; color: var(--ink-2); max-width: 640px; }

/* Финальный призыв */
.final { padding: clamp(64px, 9vw, 112px) 0; }
.glow-final { width: 900px; height: 520px; left: 50%; top: 50%; transform: translate(-50%, -50%); }
.final-inner { display: flex; flex-direction: column; align-items: center; text-align: center; }
.final .lead-sm { color: var(--d-ink-2); margin-bottom: 26px; }
.final-inner :deep(.url-form) { text-align: left; }

.lp-footer { border-top: 1px solid var(--line); background: var(--bg-alt); padding: 28px 0; font-size: 14px; color: var(--muted); }
.footer-row { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.footer-row nav { display: flex; gap: 20px; flex-wrap: wrap; }
.footer-row a { color: var(--ink-2); text-decoration: none; }
.footer-row a:hover { color: var(--ink); text-decoration: underline; }

@media (max-width: 980px) {
  .hero-grid, .compare-grid, .faq-grid { grid-template-columns: 1fr; }
  .tilt, .hero-visual:hover .tilt { transform: none; }
  .glow-hero { width: 520px; height: 520px; right: -160px; top: 72%; }
  .features { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pdf { grid-template-columns: 1fr; }
  .pdf-pages { max-width: 360px; }
}
@media (max-width: 720px) {
  .header-nav, .hide-sm { display: none; }
  .header-actions { margin-left: auto; }
  .audience, .plans, .features { grid-template-columns: 1fr; }
  .plans { gap: 24px; }
  .steps { grid-template-columns: 1fr; gap: 28px; padding-left: 0; }
  .steps::before { top: 28px; bottom: 28px; left: 27px; right: auto; width: 2px; height: auto; transform: scaleY(0); transform-origin: top; background: linear-gradient(180deg, #4f46e5, #7c3aed); }
  .steps.is-in::before { transform: scaleY(1); }
  .steps li { padding-left: 76px; min-height: 56px; }
  .step-circle { position: absolute; left: 0; top: 0; }
  .step-n { margin-top: 0; }
  .cmp-row { grid-template-columns: 64px minmax(0, 1fr) minmax(0, 1fr); gap: 10px; font-size: 14px; }
  .big { font-size: 17px; }
  .cmp-src ul { columns: 1; }
  .lead { font-size: 17px; }
}
@media (prefers-reduced-motion: reduce) {
  .hl-line { transform: none; }
  .steps::before { transform: none; }
  .steps li { opacity: 1; transform: none; }
  .tilt, .hero-visual:hover .tilt { transition: none; }
}
</style>
