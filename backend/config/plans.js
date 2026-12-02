// Тарифы — единый источник правды для создания платежа и начисления кредитов.
// Ключ monthly исторический: это пакет из 5 аудитов, а не подписка.
const PLANS = {
  single: { amount: 999, credits: 1, label: 'AI CRO Auditor: 1 аудит' },
  monthly: { amount: 2990, credits: 5, label: 'AI CRO Auditor: пакет 5 аудитов' },
  pack15: { amount: 6990, credits: 15, label: 'AI CRO Auditor: пакет 15 аудитов' }
}

module.exports = { PLANS }
