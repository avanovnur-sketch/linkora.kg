const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined
const siteUrl = import.meta.env.VITE_SITE_URL as string | undefined

if (!url || !key) {
  throw new Error(
    'Не заданы VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY. Скопируйте .env.example в .env.local и заполните значения.',
  )
}

if (/service_role|sb_secret_/i.test(key)) {
  throw new Error('В клиенте нельзя использовать секретный (service_role) ключ Supabase.')
}

export const env = {
  supabaseUrl: url,
  supabaseKey: key,
  /** Базовый адрес сайта для redirect-ссылок OAuth и писем */
  siteUrl: (siteUrl && siteUrl.replace(/\/$/, '')) || window.location.origin,
}
