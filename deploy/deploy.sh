#!/usr/bin/env bash
# Выкладка на сервер. Запускать НА СЕРВЕРЕ из корня репозитория:
#   bash deploy/deploy.sh
# Скрипт не трогает .env, nginx и не использует sudo.
#
# Переменные (необязательные):
#   WEB_ROOT   — куда копировать собранный фронтенд (если nginx смотрит не в frontend/dist)
#   BRANCH     — ветка для выкладки (по умолчанию master)
#   HEALTH_URL — адрес проверки (по умолчанию http://127.0.0.1:${PORT:-5000}/api/health)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BRANCH="${BRANCH:-master}"
cd "$ROOT"

echo "==> Проверяю backend/.env (только наличие переменных, без значений)"
if [ ! -f backend/.env ]; then
  echo "Нет backend/.env — создайте его по образцу backend/.env.example" >&2
  exit 1
fi
for var in MONGODB_URI JWT_SECRET FRONTEND_URL AITUNNEL_API_KEY AUDIT_MODEL_MAIN YOKASSA_SHOP_ID YOKASSA_SECRET_KEY; do
  if ! grep -qE "^${var}=.+" backend/.env; then
    echo "В backend/.env не задана переменная ${var}" >&2
    exit 1
  fi
done

PREV_COMMIT="$(git rev-parse HEAD)"
echo "==> Текущий коммит: ${PREV_COMMIT} (для отката: git checkout ${PREV_COMMIT} && bash deploy/deploy.sh)"

echo "==> Обновляю код (${BRANCH})"
git fetch origin "${BRANCH}"
git checkout "${BRANCH}"
git pull --ff-only origin "${BRANCH}"

echo "==> Бэкенд: зависимости и тесты"
cd "$ROOT/backend"
# Тестам нужны dev-зависимости (MongoDB в памяти), после тестов они удаляются.
# Первый прогон скачивает бинарник mongod (~100 МБ) в ~/.cache/mongodb-binaries, дальше берётся из кэша.
npm ci
npm test
npm prune --omit=dev

echo "==> Фронтенд: сборка"
cd "$ROOT/frontend"
npm ci
npm run build
if [ -n "${WEB_ROOT:-}" ]; then
  echo "==> Копирую frontend/dist в ${WEB_ROOT}"
  mkdir -p "${WEB_ROOT}"
  cp -a dist/. "${WEB_ROOT}/"
fi

echo "==> Перезапуск бэкенда (pm2)"
cd "$ROOT"
mkdir -p logs
pm2 startOrReload deploy/ecosystem.config.js --update-env
pm2 save

PORT_FROM_ENV="$(grep -E '^PORT=' backend/.env | cut -d= -f2 || true)"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:${PORT_FROM_ENV:-5000}/api/health}"
echo "==> Проверка ${HEALTH_URL}"
for i in $(seq 1 20); do
  if curl -fsS "${HEALTH_URL}" > /dev/null 2>&1; then
    echo "Готово: бэкенд отвечает"
    exit 0
  fi
  sleep 2
done
echo "Бэкенд не ответил на health-check. Логи: pm2 logs aicro-backend --lines 100" >&2
exit 1
