import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { reloadForUpdate } from './lib/appVersion'
import './index.css'

// Старая вкладка после деплоя не находит свои файлы страниц — перезагружаемся на новую версию.
// Если перезагрузка только что была, покажется экран «Вышла новая версия» с кнопкой.
window.addEventListener('vite:preloadError', (event) => {
  if (reloadForUpdate()) event.preventDefault()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
