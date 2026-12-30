import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import order from './src/data/order.json' with { type: 'json' }

// В браузер передаём только размер и контрольную сумму. Сам PDF загружается по кнопке.
const pdf = readFileSync(new URL('./public/' + order.invoice.filename, import.meta.url))

export default defineConfig({
  build: { target: ['es2020', 'safari16'] },
  define: {
    __INVOICE_META__: JSON.stringify({
      bytes: pdf.length,
      sha256: createHash('sha256').update(pdf).digest('hex'),
    }),
  },
})
