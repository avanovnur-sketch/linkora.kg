import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { reloadForUpdate } from './lib/appVersion'
import { CURRENT_LOCALE } from './i18n/locale'
import { loadLocalePack, startDomTranslation } from './i18n/domTranslate'
import { startMonitoring } from './lib/monitoring'
import './index.css'

void startMonitoring()

// Старая вкладка после деплоя не находит свои файлы страниц — перезагружаемся на новую версию.
// Если перезагрузка только что была, покажется экран «Вышла новая версия» с кнопкой.
window.addEventListener('vite:preloadError', (event) => {
  if (reloadForUpdate()) event.preventDefault()
})

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

document.documentElement.lang = CURRENT_LOCALE
if (CURRENT_LOCALE === 'ru') render()
else {
  // Словарь языка грузится до первого рендера, чтобы интерфейс сразу был на нужном языке.
  loadLocalePack(CURRENT_LOCALE)
    .then(() => {
      startDomTranslation()
      render()
    })
    .catch(() => render())
}
