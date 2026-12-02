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
          <router-link to="/login" class="btn btn-ghost btn-sm">Войти</router-link>
          <a href="#top" class="btn btn-primary btn-sm hide-sm">Проверить бесплатно</a>
        </div>
      </div>
    </header>

    <main>
      <!-- Первый экран -->
      <section id="top" class="hero">
        <div class="wrap hero-grid">
          <div class="hero-text">
            <h1>Найдём, где ваш сайт теряет заявки</h1>
            <p class="lead">ИИ проверит страницу по конверсии, UX и SEO и даст план: что исправить первым.</p>
            <UrlForm input-id="hero-url" />
          </div>

          <div class="card hero-report" aria-label="Фрагмент настоящего отчёта">
            <div class="hr-head">
              <span class="hr-domain">{{ report.domain }}</span>
              <span class="muted">{{ report.date }}</span>
            </div>
            <div class="hr-scores">
              <ScoreRing :value="report.score" :size="112" />
              <ul class="subscores">
                <li v-for="s in report.subscores" :key="s.label">
                  <span class="ss-label">{{ s.label }}</span>
                  <span class="ss-bar" aria-hidden="true"><span :style="{ width: s.value + '%' }"></span></span>
                  <span class="ss-value">{{ s.value }}</span>
                </li>
              </ul>
            </div>
            <ul class="hr-issues">
              <li v-for="(i, idx) in report.issues.slice(0, 3)" :key="idx" :class="'edge-' + i.priority">
                <span :class="['prio', i.priority]">{{ priorityLabel[i.priority] }}</span>
                <span class="hr-issue-title">{{ i.title }}</span>
              </li>
            </ul>
            <p class="hr-foot muted">Фрагмент настоящего аудита прошлой версии этого сайта</p>
          </div>
        </div>
      </section>

      <!-- Пример отчёта -->
      <section id="sample" class="section alt">
        <div class="wrap">
          <div class="section-head">
            <h2>Пример отчёта</h2>
            <p>Аудит aicroauditor.com от {{ report.date }}, до редизайна. Нажмите на проблему: видно, почему это важно, что сделать и на каких данных основан вывод. По этому отчёту мы и переделали главную.</p>
          </div>
          <div class="sample-grid">
            <div class="issues">
              <details v-for="(i, idx) in report.issues" :key="idx" :class="['issue card', 'edge-' + i.priority]" :open="idx === 0">
                <summary>
                  <span :class="['prio', i.priority]">{{ priorityLabel[i.priority] }}</span>
                  <span class="issue-title">{{ i.title }}</span>
                  <ChevronDown class="chev" :size="18" aria-hidden="true" />
                </summary>
                <div class="issue-body">
                  <div>
                    <h3>Почему это важно</h3>
                    <p>{{ i.why }}</p>
                  </div>
                  <div>
                    <h3>Что сделать</h3>
                    <p>{{ i.todo }}</p>
                  </div>
                  <div>
                    <h3>На чём основано</h3>
                    <ul class="evidence">
                      <li v-for="e in i.evidence" :key="e">{{ e }}</li>
                    </ul>
                  </div>
                </div>
              </details>
            </div>

            <aside class="pdf" aria-label="Страницы PDF-отчёта">
              <p class="pdf-caption"><FileText :size="16" aria-hidden="true" /> Тот же отчёт в PDF</p>
              <div class="pdf-pages">
                <div class="page" aria-hidden="true">
                  <div class="pg-brand">AI CRO Auditor</div>
                  <div class="pg-title">Аудит сайта</div>
                  <div class="pg-domain">{{ report.domain }}</div>
                  <div class="pg-date">{{ report.date }}</div>
                  <div class="pg-ring"><ScoreRing :value="report.score" :size="64" :stroke="5" /></div>
                </div>
                <div class="page" aria-hidden="true">
                  <div class="pg-h">Главные проблемы</div>
                  <div v-for="(i, idx) in report.issues" :key="idx" :class="['pg-item', 'edge-' + i.priority]">
                    <span class="pg-line w80"></span><span class="pg-line w60"></span>
                  </div>
                </div>
                <div class="page" aria-hidden="true">
                  <div class="pg-h">План работ</div>
                  <div v-for="n in 4" :key="n" class="pg-week">
                    <span class="pg-week-n">Неделя {{ n }}</span>
                    <span class="pg-line w70"></span><span class="pg-line w50"></span>
                  </div>
                </div>
              </div>
              <p class="muted small">Макет оформления PDF. Обложка с доменом и датой, затем проблемы по приоритетам и план.</p>
            </aside>
          </div>
        </div>
      </section>

      <!-- Что внутри -->
      <section class="section">
        <div class="wrap">
          <div class="section-head">
            <h2>Что внутри отчёта</h2>
            <p>Проверяется одна страница по ссылке: главная, лендинг или карточка товара.</p>
          </div>
          <ul class="features">
            <li v-for="f in features" :key="f.title">
              <component :is="f.icon" :size="22" :stroke-width="1.8" class="f-icon" aria-hidden="true" />
              <h3>{{ f.title }}</h3>
              <p>{{ f.text }}</p>
            </li>
          </ul>
        </div>
      </section>

      <!-- Как это работает -->
      <section class="section alt">
        <div class="wrap">
          <div class="section-head"><h2>Как это работает</h2></div>
          <ol class="steps">
            <li v-for="(s, idx) in steps" :key="s.title">
              <component :is="s.icon" :size="22" :stroke-width="1.8" class="f-icon" aria-hidden="true" />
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
          <div class="section-head"><h2>Кому подходит</h2></div>
          <ul class="audience">
            <li v-for="a in audience" :key="a.title" class="card">
              <component :is="a.icon" :size="22" :stroke-width="1.8" class="f-icon" aria-hidden="true" />
              <h3>{{ a.title }}</h3>
              <p>{{ a.text }}</p>
            </li>
          </ul>
        </div>
      </section>

      <!-- Сравнение с ручным аудитом -->
      <section class="section alt">
        <div class="wrap compare-grid">
          <div>
            <h2>Ручной аудит или ИИ</h2>
            <p class="lead-sm">Ручной аудит конверсии у агентств стоит от 3 600 до 90 000 ₽ и занимает несколько дней. Здесь 999 ₽ и несколько минут.</p>
            <p class="caveat">ИИ-аудит не заменяет эксперта, но показывает, с чего начать.</p>
          </div>
          <div class="card compare">
            <div class="cmp-row cmp-head"><span></span><span>Агентство</span><span>AI CRO Auditor</span></div>
            <div class="cmp-row"><span>Цена</span><span><span class="nw">3 600</span>–<span class="nw">90 000 ₽</span></span><strong class="nw">999 ₽</strong></div>
            <div class="cmp-row"><span>Срок</span><span>несколько дней</span><strong>несколько минут</strong></div>
            <div class="cmp-row"><span>Глубина</span><span>эксперт смотрит весь сайт, аналитику, интервью</span><strong>одна страница по открытым данным</strong></div>
            <p class="muted small cmp-src">Цены агентств: открытые прайсы на 02.12.2026.</p>
          </div>
        </div>
      </section>

      <!-- Тарифы -->
      <section id="pricing" class="section">
        <div class="wrap">
          <div class="section-head">
            <h2>Тарифы</h2>
            <p>Первый аудит бесплатный. Дальше аудиты покупаются кредитами: один кредит на одну проверку.</p>
          </div>
          <ul class="plans">
            <li v-for="p in plans" :key="p.title" class="card plan">
              <h3>{{ p.title }}</h3>
              <p class="price">{{ p.price }}</p>
              <p class="per">{{ p.per }}</p>
              <p class="plan-text">{{ p.text }}</p>
              <ul class="plan-list">
                <li><Check :size="16" aria-hidden="true" /> Полный отчёт и PDF</li>
                <li v-if="p.pack"><Check :size="16" aria-hidden="true" /> Кредиты не сгорают</li>
              </ul>
              <router-link to="/register" class="btn btn-ghost plan-btn">Купить</router-link>
            </li>
          </ul>
        </div>
      </section>

      <!-- Вопросы -->
      <section id="faq" class="section alt">
        <div class="wrap faq-grid">
          <h2>Вопросы</h2>
          <div class="faq">
            <details v-for="q in faq" :key="q.q" class="faq-item">
              <summary>{{ q.q }}<ChevronDown class="chev" :size="18" aria-hidden="true" /></summary>
              <p>{{ q.a }}</p>
            </details>
          </div>
        </div>
      </section>

      <!-- Финальный призыв -->
      <section class="section final">
        <div class="wrap final-inner">
          <h2>Проверьте свою страницу</h2>
          <p class="lead-sm">Вставьте ссылку. Первый отчёт бесплатно.</p>
          <UrlForm input-id="final-url" />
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
import '../components/landing/landing.css'
import {
  ScanSearch, ChevronDown, FileText, Check, ListChecks, Gauge, MousePointerClick, Search, ShieldCheck,
  ClipboardList, Link2, Sparkles, FileCheck2, Store, Megaphone, Briefcase
} from 'lucide-vue-next'
import ScoreRing from '../components/landing/ScoreRing.vue'
import UrlForm from '../components/landing/UrlForm.vue'
import { sampleReport as report, priorityLabel } from '../components/landing/sample.js'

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
  { title: '5 аудитов', price: '2 990 ₽', per: '598 ₽ за аудит', text: 'Несколько страниц или повторная проверка после правок.', pack: true },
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
/* Шапка */
.lp-header { position: sticky; top: 0; z-index: 20; background: rgba(255, 255, 255, 0.96); border-bottom: 1px solid var(--line); backdrop-filter: saturate(1.2) blur(6px); }
.header-row { display: flex; align-items: center; gap: 24px; height: 64px; }
.logo { display: inline-flex; align-items: center; gap: 10px; font: 700 17px/1 var(--font-head); color: var(--ink); text-decoration: none; letter-spacing: -0.01em; }
.logo-mark { width: 30px; height: 30px; border-radius: 7px; background: var(--accent); color: #fff; display: grid; place-items: center; }
.header-nav { display: flex; gap: 28px; margin-left: auto; }
.header-nav a { color: var(--ink-2); text-decoration: none; font-size: 15px; }
.header-nav a:hover { color: var(--ink); }
.header-actions { display: flex; gap: 10px; margin-left: 12px; }
.btn-sm { height: 40px; padding: 0 16px; font-size: 15px; }

/* Первый экран */
.hero { padding: clamp(40px, 7vw, 88px) 0 clamp(56px, 8vw, 96px); }
.hero-grid { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); gap: clamp(32px, 5vw, 72px); align-items: center; }
.lead { font-size: 19px; color: var(--ink-2); margin: 20px 0 28px; max-width: 560px; }
.hero-report { padding: 22px; }
.hr-head { display: flex; justify-content: space-between; gap: 12px; font-size: 14px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
.hr-domain { font-weight: 600; }
.hr-scores { display: flex; gap: 22px; align-items: center; padding: 18px 0; border-bottom: 1px solid var(--line); }
.subscores { list-style: none; margin: 0; padding: 0; flex: 1; display: grid; gap: 9px; }
.subscores li { display: grid; grid-template-columns: 92px minmax(0, 1fr) 28px; gap: 10px; align-items: center; font-size: 14px; }
.ss-label { color: var(--ink-2); }
.ss-bar { height: 6px; background: var(--line); border-radius: 3px; overflow: hidden; }
.ss-bar span { display: block; height: 100%; background: var(--accent); }
.ss-value { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
.hr-issues { list-style: none; margin: 14px 0 0; padding: 0; display: grid; gap: 8px; }
.hr-issues li { display: grid; gap: 2px; padding: 8px 12px; background: var(--bg-alt); border-radius: 0 6px 6px 0; }
.hr-issue-title { font-size: 14px; color: var(--ink); line-height: 1.4; }
.hr-foot { font-size: 12px; margin-top: 12px; }

/* Пример отчёта */
.sample-grid { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 40px; align-items: start; }
.issues { display: grid; gap: 10px; }
.issue { border-radius: 0 var(--radius) var(--radius) 0; padding: 0; }
.issue summary { list-style: none; display: grid; grid-template-columns: 76px minmax(0, 1fr) 20px; gap: 12px; align-items: center; padding: 16px 18px; cursor: pointer; }
.issue summary::-webkit-details-marker { display: none; }
.issue-title { font-weight: 600; line-height: 1.4; }
.chev { color: var(--muted); transition: transform .2s; }
details[open] > summary .chev { transform: rotate(180deg); }
.issue-body { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px; padding: 4px 18px 20px; border-top: 1px solid var(--line); margin: 0 0 0 0; }
.issue-body > div { padding-top: 14px; }
.issue-body h3 { font-size: 14px; color: var(--muted); font-weight: 600; margin-bottom: 6px; letter-spacing: 0; font-family: var(--font-text); }
.issue-body p, .evidence { font-size: 15px; color: var(--ink-2); }
.evidence { margin: 0; padding-left: 18px; }
.evidence li { margin-bottom: 4px; }

.pdf { position: sticky; top: 88px; }
.pdf-caption { display: flex; align-items: center; gap: 8px; font-weight: 600; margin-bottom: 12px; }
.pdf-pages { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin-bottom: 10px; }
.page { aspect-ratio: 210 / 297; background: #fff; border: 1px solid var(--line); border-radius: 4px; padding: 10px 8px; display: flex; flex-direction: column; gap: 5px; overflow: hidden; }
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
.small { font-size: 13px; }

/* Что внутри, шаги, аудитория */
.features { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid var(--line); border-left: 1px solid var(--line); }
.features li { padding: 28px 24px; border-right: 1px solid var(--line); border-bottom: 1px solid var(--line); }
.features h3, .steps h3, .audience h3 { margin: 14px 0 6px; }
.features p, .steps p, .audience p { color: var(--ink-2); font-size: 15px; }
.f-icon { color: var(--accent); }
.steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px; }
.step-n { display: block; margin-top: 14px; font-size: 13px; color: var(--muted); }
.steps h3 { margin-top: 4px; }
.audience { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.audience li { padding: 24px; }

/* Сравнение */
.compare-grid { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); gap: clamp(32px, 5vw, 64px); align-items: center; }
.lead-sm { font-size: 18px; color: var(--ink-2); margin-top: 16px; }
.caveat { margin-top: 16px; padding-left: 14px; border-left: 3px solid var(--accent); color: var(--ink); }
.compare { padding: 8px 22px 16px; }
.cmp-row { display: grid; grid-template-columns: 90px minmax(0, 1fr) minmax(0, 1fr); gap: 16px; padding: 14px 0; border-bottom: 1px solid var(--line); font-size: 15px; color: var(--ink-2); }
.cmp-row strong { color: var(--ink); font-weight: 600; }
.cmp-head { font-size: 13px; color: var(--muted); font-weight: 600; }
.cmp-src { margin-top: 12px; }
.nw { white-space: nowrap; }

/* Тарифы */
.plans { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.plan { padding: 28px 24px; display: flex; flex-direction: column; }
.price { font: 700 36px/1.1 var(--font-head); letter-spacing: -0.02em; margin-top: 14px; }
.per { color: var(--muted); font-size: 14px; margin-top: 4px; }
.plan-text { color: var(--ink-2); margin-top: 16px; font-size: 15px; }
.plan-list { list-style: none; margin: 16px 0 24px; padding: 0; display: grid; gap: 8px; font-size: 15px; }
.plan-list li { display: flex; align-items: center; gap: 8px; }
.plan-list svg { color: var(--advice); flex: none; }
.plan-btn { margin-top: auto; }

/* Вопросы */
.faq-grid { display: grid; grid-template-columns: minmax(0, 0.6fr) minmax(0, 1.4fr); gap: 40px; align-items: start; }
.faq { border-top: 1px solid var(--line); }
.faq-item { border-bottom: 1px solid var(--line); }
.faq-item summary { list-style: none; display: flex; justify-content: space-between; gap: 16px; padding: 18px 0; cursor: pointer; font-weight: 600; font-size: 17px; }
.faq-item summary::-webkit-details-marker { display: none; }
.faq-item p { padding: 0 0 18px; color: var(--ink-2); max-width: 640px; }

/* Финал и подвал */
.final-inner { display: flex; flex-direction: column; align-items: center; text-align: center; }
.final-inner .lead-sm { margin-bottom: 24px; }
.final-inner :deep(.url-form) { text-align: left; }
.lp-footer { border-top: 1px solid var(--line); background: var(--bg-alt); padding: 28px 0; font-size: 14px; color: var(--muted); }
.footer-row { display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.footer-row nav { display: flex; gap: 20px; flex-wrap: wrap; }
.footer-row a { color: var(--ink-2); text-decoration: none; }
.footer-row a:hover { color: var(--ink); text-decoration: underline; }

@media (max-width: 980px) {
  .hero-grid, .sample-grid, .compare-grid, .faq-grid { grid-template-columns: 1fr; }
  .pdf { position: static; }
  .pdf-pages { max-width: 420px; }
  .features { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .issue-body { grid-template-columns: 1fr; gap: 0; }
}
@media (max-width: 720px) {
  .header-nav, .hide-sm { display: none; }
  .header-actions { margin-left: auto; }
  .steps, .audience, .plans { grid-template-columns: 1fr; gap: 16px; }
  .features { grid-template-columns: 1fr; }
  .hr-scores { flex-direction: column; align-items: stretch; }
  .hr-scores :deep(.ring) { align-self: center; }
  .issue summary { grid-template-columns: minmax(0, 1fr) 20px; }
  .issue summary .prio { grid-column: 1 / -1; }
  .cmp-row { grid-template-columns: 70px minmax(0, 1fr) minmax(0, 1fr); gap: 10px; font-size: 14px; }
  .lead { font-size: 17px; }
}
</style>
