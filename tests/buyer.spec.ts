import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { order, examples, money, type Example } from '../src/order.ts'

const problems = new WeakMap<Page, string[]>()

test.beforeEach(async ({ page }) => {
  const errors: string[] = []
  problems.set(page, errors)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().includes('Failed to load resource')) {
      errors.push(message.text())
    }
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: /Заявка № 853933/ })).toBeVisible()
})

test.afterEach(async ({ page }) => {
  expect(problems.get(page)).toEqual([])
})

async function selectExample(page: Page, key: Example) {
  await page.getByRole('button', { name: /Демо/ }).click()
  await page.getByRole('button', { name: new RegExp(examples[key].label) }).click()
  await expect(page.locator('.picker-list')).toBeHidden()
}

test('В заявке сохранены исходное название, товар, количество, цены и сроки', async ({ page }) => {
  await expect(page.locator('.bill')).toContainText('131 786 ₽')
  await expect(page.locator('.payment')).toHaveText('Не оплачен')
  await expect(page.locator('tbody tr')).toHaveCount(10)
  for (const item of order.items) {
    const row = page.locator(`[data-item="${item.id}"]`)
    await expect(row.locator('.requested')).toContainText(item.clientName)
    await expect(row.locator('.quantity')).toContainText(item.quantity + ' ' + item.unit)
    if (item.status === 'matched') {
      await expect(row.locator('.suggested')).toContainText(item.supplierName!)
      await expect(row.locator('.suggested')).toContainText(item.supplierSku!)
      await expect(row.locator('.price')).toContainText(money(item.unitPriceKopecks!))
      await expect(row.locator('.subtotal')).toContainText(money(item.lineTotalKopecks!))
      await expect(row.locator('.eta')).toContainText(item.id < 8 ? '2–3 рабочих дня' : '5–7 рабочих дней')
    } else {
      await expect(row).toContainText('Ожидает подбора')
      await expect(row).toContainText('Не входит в итог')
      await expect(row).not.toContainText('₽')
    }
  }
})

test('Ссылка на недостающий товар, фильтры и возврат ко всем строкам', async ({ page }) => {
  await page.getByRole('button', { name: 'Показать позицию в подборе' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('tbody tr')).toContainText('Тройник DN160/110 45°')
  await expect(page.locator('#items-title')).toBeFocused()
  await page.getByRole('button', { name: 'Показать все позиции' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(10)
  await page.getByRole('button', { name: /Подобрано 9/ }).click()
  await expect(page.locator('tbody tr')).toHaveCount(9)
  await expect(page.locator('.totals')).toContainText('131 786 ₽')
  await page.getByRole('button', { name: /В подборе 1/ }).click()
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(page.locator('.bill')).toContainText('131 786 ₽')
  await page.getByRole('button', { name: /Все 10/ }).click()
  await expect(page.locator('tbody tr')).toHaveCount(10)
  await page.getByRole('link', { name: 'Наверх' }).click()
  await expect(page.locator('#page-title')).toBeFocused()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test('Смена этапа сбрасывает фильтр, наличие счёта отделено от его оплаты', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: /В подборе 1/ }).click()
  for (const key of ['received', 'picking', 'complete', 'partial'] as const) {
    await selectExample(page, key)
    await expect(page.locator('tbody tr')).toHaveCount(10)
    await expect(page.locator('.steps [aria-current]')).toHaveCount(1)
    if (key === 'received' || key === 'picking') {
      await expect(page.locator('.bill')).toContainText('на часть товаров ещё во время подбора')
      await expect(page.locator('.primary')).toHaveCount(0)
      await expect(page.locator('.payment')).toHaveCount(0)
      await expect(page.locator('.no-match')).toHaveCount(key === 'received' ? 10 : 6)
      if (key === 'received') await expect(page.locator('main')).not.toContainText('₽')
      else await expect(page.locator('.estimate')).toContainText('54 734 ₽')
    } else {
      await expect(page.locator('.payment')).toHaveText('Не оплачен')
      await expect(page.locator('.no-match')).toHaveText(key === 'complete' ? 'Нет предложения' : 'Ожидает подбора')
    }
    if (process.env.CAPTURE) await page.screenshot({path: testInfo.outputPath(key + '.png')})
  }
  await page.reload()
  await expect(page.locator('.no-match')).toHaveText('Ожидает подбора')
})

test('Реквизиты, возврат фокуса, выбор этапа и скачивание с клавиатуры', async ({ page }) => {
  const btn = page.getByRole('button', { name: /Реквизиты/ })
  await page.keyboard.press('Tab')
  await expect(btn).toBeFocused()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  for (const text of ['ООО Учебный покупатель', '0000000000', '000000000', 'Учебный адрес, дом 0', 'buyer@example.com']) {
    await expect(dialog.getByText(text, {exact: true})).toBeVisible()
  }
  await page.keyboard.press('Escape')
  await expect(btn).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('.picker-list')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.locator('.picker-list button').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.locator('.picker-button')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('.inline-action').first()).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('.primary')).toBeFocused()
  const file = page.waitForEvent('download')
  await page.keyboard.press('Enter')
  expect((await file).suggestedFilename()).toBe('Счёт-DEMO-853933.pdf')
})

test('Двойное нажатие даёт один PDF, файл совпадает с оригиналом', async ({ page }) => {
  let downloads = 0
  page.on('download', () => downloads++)
  const file = page.waitForEvent('download')
  await page.locator('.primary').dblclick()
  const download = await file
  const bytes = await readFile(await download.path())
  const original = await readFile('public/invoice-demo.pdf')
  expect(bytes.equals(original)).toBe(true)
  expect(downloads).toBe(1)
  await expect(page.locator('.payment')).toHaveText('Не оплачен')
})

test('Недоступный и неверный PDF, загрузка, повтор без потери фильтра', async ({ page }) => {
  let calls = 0
  let release!: () => void
  const wait = new Promise<void>(resolve => { release = resolve })
  await page.route('**/invoice-demo.pdf', async route => {
    calls++
    if (calls === 1) {
      await wait
      await route.fulfill({ status: 503 })
    } else if (calls === 2) await route.fulfill({ status: 200, body: '<html>Нет PDF</html>' })
    else await route.continue()
  })
  await page.getByRole('button', { name: /Подобрано 9/ }).click()
  await page.locator('.primary').click()
  await expect(page.locator('.primary')).toContainText('Загружаем')
  release()
  await expect(page.getByRole('alert')).toContainText('недоступен на сервере')
  await page.getByRole('button', {name: /Скачать ещё раз/}).click()
  await expect(page.getByRole('alert')).toContainText('неверный файл')
  const result = page.waitForEvent('download')
  await page.getByRole('button', {name: /Скачать ещё раз/}).click()
  expect(await (await result).failure()).toBeNull()
  expect(calls).toBe(3)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('tbody tr')).toHaveCount(9)
})
