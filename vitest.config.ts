import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

// Модульные тесты: чистая логика без браузера и без базы.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
