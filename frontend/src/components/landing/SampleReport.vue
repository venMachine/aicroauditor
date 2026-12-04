<template>
  <!-- Пример отчёта: слепок настоящего аудита этой страницы (src/data/sampleReport.json), без запросов к API -->
  <section id="sample" class="sample-sec" aria-labelledby="sample-h">
    <div class="wrap sample-grid">
      <div class="sample-side">
        <h2 id="sample-h">Пример отчёта</h2>
        <p class="lead">Мы проверили эту страницу своим же сервисом. Ниже часть отчёта без правок, целиком он открывается по ссылке.</p>
        <p class="meta">{{ sample.url }} · {{ dateLabel }}</p>

        <div class="score" aria-label="Общая оценка">
          <span class="score-n">{{ sample.score }}</span>
          <span class="score-of">из 100<br />общая оценка</span>
        </div>
        <ul class="subs">
          <li v-for="s in sample.subscores" :key="s.key">
            <span class="subs-name">{{ labels[s.key] || s.key }}</span>
            <span class="subs-bar" aria-hidden="true"><span :style="{ width: s.value + '%' }"></span></span>
            <span class="subs-val">{{ s.value }}</span>
          </li>
        </ul>

        <div class="actions">
          <a class="btn btn-coral" :href="`/r/${sample.shareToken}`">Открыть полный отчёт</a>
          <a class="btn btn-line" :href="`/api/audit/shared/${sample.shareToken}/pdf`" download>Скачать PDF</a>
        </div>
      </div>

      <ul class="sample-issues">
        <li v-for="i in sample.issues" :key="i.issue" :class="['s-issue', `p-${i.priorityCode}`]">
          <p class="s-prio">{{ i.priority }}</p>
          <h3>{{ i.issue }}</h3>
          <p class="s-label">На чём основано</p>
          <p class="s-text">{{ i.evidence }}</p>
          <p class="s-label">Что сделать</p>
          <p class="s-text">{{ i.recommendation }}</p>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup>
import sample from '../../data/sampleReport.json'

const labels = { conversion: 'Конверсия', ux: 'UX', seo: 'SEO', speed: 'Скорость', security: 'Безопасность' }
// Дата из слепка, без часового пояса: одинаково при пререндере и в браузере
const [y, m, d] = sample.date.split('-').map(Number)
const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
const dateLabel = `${d} ${months[m - 1]} ${y}`
</script>

<style scoped>
.sample-sec { background: var(--white, #fff); padding: clamp(64px, 9vw, 120px) 0; }
.sample-grid { display: grid; grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr); gap: clamp(32px, 5vw, 72px); align-items: start; }
.lead { color: var(--ink-2); margin-top: 16px; max-width: 42ch; }
.meta { color: var(--muted); font-size: 15px; margin-top: 10px; }

.score { display: flex; align-items: center; gap: 14px; margin-top: 32px; }
.score-n { font: 700 64px/1 var(--head); letter-spacing: -0.03em; color: var(--ink); }
.score-of { color: var(--muted); font-size: 15px; line-height: 1.3; }

.subs { list-style: none; padding: 0; margin: 24px 0 0; display: grid; gap: 10px; max-width: 420px; }
.subs li { display: grid; grid-template-columns: 112px minmax(0, 1fr) 32px; align-items: center; gap: 12px; font-size: 15px; }
.subs-name { color: var(--ink-2); }
.subs-bar { height: 8px; border-radius: 99px; background: var(--mist); overflow: hidden; }
.subs-bar span { display: block; height: 100%; border-radius: inherit; background: var(--ultra); }
.subs-val { text-align: right; font-weight: 600; color: var(--ink); font-variant-numeric: tabular-nums; }

.actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 32px; }

.sample-issues { list-style: none; padding: 0; margin: 0; display: grid; gap: 14px; }
.s-issue { position: relative; padding: 20px 22px 20px 26px; border-radius: 18px; background: var(--mist); }
.s-issue::before { content: ''; position: absolute; left: 0; top: 16px; bottom: 16px; width: 4px; border-radius: 0 4px 4px 0; background: var(--prio); }
.p-critical { --prio: #ff5a3c; --prio-ink: #c8331a; }
.p-important { --prio: #ff9b85; --prio-ink: #b4451f; }
.p-advice { --prio: #8f8ff7; --prio-ink: #2f2fe4; }
.s-prio { font-size: 13px; font-weight: 600; color: var(--prio-ink); margin: 0 0 4px; }
.s-issue h3 { font: 500 18px/1.35 var(--head); letter-spacing: -0.01em; color: var(--ink); margin: 0 0 12px; }
.s-label { font-size: 13px; font-weight: 600; color: var(--muted); margin: 10px 0 2px; }
.s-text { color: var(--ink-2); font-size: 16px; margin: 0; }

@media (max-width: 860px) {
  .sample-grid { grid-template-columns: 1fr; }
}
@media (max-width: 420px) {
  .subs li { grid-template-columns: 96px minmax(0, 1fr) 28px; }
  .actions .btn { flex: 1 1 100%; justify-content: center; }
}
</style>
