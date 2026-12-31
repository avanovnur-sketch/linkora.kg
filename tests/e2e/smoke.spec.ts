import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  // Каждый тест начинает на русском, как новый посетитель
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e-init')) {
      localStorage.clear()
      sessionStorage.setItem('e2e-init', '1')
    }
  })
})

test('главная открывается без ошибок в коде страницы', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  expect(errors).toEqual([])
})

test('страница входа показывает форму', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Пароль', { exact: true })).toBeVisible()
})

test('неизвестный адрес показывает страницу 404', async ({ page }) => {
  await page.goto('/no-such-page-123')
  await expect(page.getByText('Страница не найдена').first()).toBeVisible()
})

test('переключение языка на английский и кыргызский', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Язык интерфейса' }).click()
  await page.getByRole('menuitem', { name: 'English' }).click()
  await expect(page.getByRole('heading', { name: 'Sign in to your account' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')

  await page.getByRole('button', { name: 'Interface language' }).click()
  await page.getByRole('menuitem', { name: 'Кыргызча' }).click()
  await expect(page.getByRole('heading', { name: 'Аккаунтка кирүү' })).toBeVisible()
})

test('кабинет без входа отправляет на страницу входа', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/login/)
})

test('страница безопасности и код 2FA закрыты без входа', async ({ page }) => {
  await page.goto('/dashboard/security')
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard%2Fsecurity/)
  await page.goto('/login/2fa')
  await expect(page).toHaveURL(/\/login$/)
})
