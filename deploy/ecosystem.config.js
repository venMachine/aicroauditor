// Конфиг pm2 для бэкенда.
// Важно: ровно один экземпляр (fork). Очередь Puppeteer и фоновые аудиты живут в памяти процесса,
// в режиме cluster лимиты перестанут работать.
const path = require('path')

module.exports = {
  apps: [
    {
      name: 'aicro-backend',
      cwd: path.join(__dirname, '..', 'backend'),
      script: 'server.js',
      exec_mode: 'fork',
      instances: 1,
      env: { NODE_ENV: 'production' },
      max_memory_restart: '1500M',
      // Даём текущим запросам завершиться при reload
      kill_timeout: 12000,
      time: true,
      out_file: path.join(__dirname, '..', 'logs', 'backend.out.log'),
      error_file: path.join(__dirname, '..', 'logs', 'backend.err.log')
    }
  ]
}
