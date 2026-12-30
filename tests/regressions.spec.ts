import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('Прямые углы таблицы, радиусы элементов и выравнивание чисел', async ({ page }) => {
  await page.goto('/')
  await page.locator('tbody').waitFor()
  await page.evaluate(() => document.fonts.ready)
  const issues = await page.evaluate(() => {
    const errors: string[] = []
    function check(selectors: string, property: string, expected: string) {
      const nodes = document.querySelectorAll(selectors)
      if (!nodes.length) errors.push(selectors)
      nodes.forEach(el => {
        if (getComputedStyle(el).getPropertyValue(property) !== expected) {
          errors.push(el.tagName + '.' + el.className + ' ' + property)
        }
      })
    }
    check('.table-frame, table, tr, th, td, .filters button:nth-child(2)', 'border-radius', '0px')
    check('button:not(.filters button), .filters', 'border-radius', '4px')
    check('.progress, .bill, dialog', 'border-radius', '8px')
    check('.number, .eta, .totals', 'text-align', 'right')
    check('.number, .totals', 'font-variant-numeric', 'tabular-nums')
    if (getComputedStyle(document.querySelector('table')!).display === 'table') {
      const header = document.querySelector('thead tr')!.getBoundingClientRect()
      if (header.height !== 64) errors.push('Шапка таблицы')
      for (const row of document.querySelectorAll('tbody tr')) {
        if (row.getBoundingClientRect().height < header.height) errors.push('Высота строки')
        for (const cell of row.querySelectorAll<HTMLTableCellElement>('.number, .eta')) {
          const label = document.querySelectorAll('thead th')[cell.cellIndex]!
          const edge = (el: Element) => el.getBoundingClientRect().right - parseFloat(getComputedStyle(el).paddingRight)
          if (Math.abs(edge(label) - edge(cell)) > 1) errors.push('Граница столбца ' + cell.cellIndex)
        }
      }
    }
    return errors
  })
  expect(issues).toEqual([])
})

test('На низком экране и с крупным шрифтом доступен последний этап', async ({ page }, info) => {
  await page.goto('/')
  const sizes: [number, number, number][] = info.project.name === 'phone'
    ? [[568, 320, 100], [320, 480, 200], [390, 844, 200]]
    : [[844, 390, 100], [800, 900, 200], [1280, 800, 150], [1440, 900, 200]]
  for (const [width, height, scale] of sizes) {
    await page.setViewportSize({ width, height })
    await page.locator('html').evaluate((node, size) => { node.style.fontSize = size + '%' }, scale)
    await page.locator('.picker-button').waitFor()
    await page.evaluate(() => document.fonts.ready)
    await expect(page.locator('.org:visible, .mobile-payer:visible')).toHaveText('ООО Учебный покупатель')
    const breaks = await page.evaluate(() => {
      const range = document.createRange()
      return Array.from(document.querySelectorAll('.steps li > span:last-child, .subtotal')).filter(el => {
        const text = el.matches('.subtotal') ? el.lastChild! : el.firstChild!
        range.selectNodeContents(text)
        return range.getClientRects().length > 1
      }).map(el => el.textContent)
    })
    expect(breaks).toEqual([])
    await page.locator('.picker-button').click()
    const menu = page.locator('.picker-list')
    await expect(menu).toBeVisible()
    const box = await page.locator('.picker-dialog').boundingBox()
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.y + box!.height).toBeLessThanOrEqual(height + 1)
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1)
    await menu.locator('button').last().click()
    await expect(page.locator('.progress h2')).toHaveText('Предложение готово')
    await expect(page.locator('.bill')).toContainText('В PDF позиция № 10 ещё в подборе')
  }
})

test('Повреждение внутри PDF не приводит к сохранению, повтор выдаёт исходник', async ({ page }) => {
  const original = await readFile('public/invoice-demo.pdf')
  const damaged = Buffer.from(original)
  damaged[1500] = damaged[1500]! ^ 1
  const files: string[] = []
  page.on('download', file => files.push(file.suggestedFilename()))
  await page.route('**/invoice-demo.pdf', route => route.fulfill({
    contentType: 'application/pdf', body: damaged,
  }), { times: 1 })
  await page.goto('/')
  await page.locator('.primary').click()
  await expect(page.getByRole('alert')).toBeVisible()
  expect(files).toEqual([])
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Скачать ещё раз/ }).click()
  expect((await readFile(await (await download).path())).equals(original)).toBe(true)
  expect(files).toEqual(['Счёт-DEMO-853933.pdf'])
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('При смене этапа незавершённое скачивание отменяется', async ({ page }) => {
  let resume!: () => void
  const hold = new Promise<void>(resolve => { resume = resolve })
  const files: string[] = []
  page.on('download', file => files.push(file.suggestedFilename()))
  await page.route('**/invoice-demo.pdf', async route => {
    await hold
    await route.continue()
  }, { times: 1 })
  await page.goto('/')
  const started = page.waitForRequest('**/invoice-demo.pdf')
  const cancelled = page.waitForEvent('requestfailed', r => r.url().endsWith('/invoice-demo.pdf'))
  await page.locator('.primary').click()
  await started
  await page.locator('.picker-button').click()
  await page.locator('.picker-list button').first().click()
  await expect(page.locator('.bill')).toContainText('Счёт ещё не выставлен')
  resume()
  await cancelled
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(files).toEqual([])
  await page.locator('.picker-button').click()
  await page.locator('.picker-list button').nth(2).click()
  const download = page.waitForEvent('download')
  await page.locator('.primary').click()
  expect(await (await download).failure()).toBeNull()
  expect(files).toEqual(['Счёт-DEMO-853933.pdf'])
})

test('При сбое загрузки скрипта есть понятный способ повторить', async ({ page }) => {
  await page.route('**/assets/*.js', route => route.abort(), { times: 1 })
  await page.goto('/')
  await expect(page.locator('.startup')).toContainText('Если заявка не появилась')
  await page.getByRole('link', { name: 'обновите страницу' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(10)
  await expect(page.locator('.startup')).toHaveCount(0)
})

test('В браузере без новых методов AbortSignal и Popover можно получить PDF и сменить этап', async ({ page }) => {
  await page.addInitScript(() => {
    for (const key of ['any', 'timeout']) Object.defineProperty(AbortSignal, key, { value: undefined })
    Object.defineProperty(AbortSignal.prototype, 'throwIfAborted', { value: undefined })
    for (const key of ['popover', 'hidePopover', 'showPopover', 'togglePopover']) {
      Reflect.deleteProperty(HTMLElement.prototype, key)
    }
    Reflect.deleteProperty(HTMLButtonElement.prototype, 'popoverTargetElement')
  })
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('/')
  const menu = page.locator('.picker-dialog')
  await expect(page.locator('[popover], [popovertarget]')).toHaveCount(0)
  await expect(page.locator('.primary')).toBeVisible()
  await expect(menu).toBeHidden()
  const file = page.waitForEvent('download')
  await page.locator('.primary').click()
  const original = await readFile('public/invoice-demo.pdf')
  expect((await readFile(await (await file).path())).equals(original)).toBe(true)
  await expect(page.locator('.file-format')).toHaveText('PDF · ' + Math.ceil(original.length / 1024) + ' КБ')
  const trigger = page.getByRole('button', { name: /Демо/ })
  await trigger.click()
  await expect(menu).toBeVisible()
  await menu.getByRole('button', { name: /Заявка принята/ }).click()
  await expect(page.locator('.progress h2')).toHaveText('Получили вашу заявку')
  await expect(page.locator('.primary')).toHaveCount(0)
  await trigger.click()
  await menu.getByRole('button', { name: /Закрыть/ }).click()
  await expect(menu).toBeHidden()
  await expect(trigger).toBeFocused()
  expect(errors).toEqual([])
})

test('У обеих сумм есть причина исключения товара и понятен следующий шаг', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.progress p')).toContainText('Дождитесь ответа поставщика. Сейчас платить не нужно.')
  await expect(page.locator('.progress p')).toContainText('Если найдём, добавим стоимость к сумме заявки.')
  const notes = page.locator('.bill .amount-note, .totals .amount-note')
  const pending = 'Без позиции № 10. Её цена пока неизвестна.'
  await expect(notes).toHaveText([pending, pending])
  await page.getByRole('button', { name: /Подобрано 9/ }).click()
  await expect(notes).toHaveText([pending, pending])
  await page.locator('.picker-button').click()
  await page.getByRole('button', { name: /Подбор завершён/ }).click()
  await expect(page.locator('.progress p')).toContainText('Проверьте остальные позиции и скачайте счёт.')
  await expect(page.locator('.progress p')).toContainText('после оплаты товары отгрузят в сроки из таблицы')
  await expect(page.locator('.progress p')).toContainText('Этот счёт учебный, платить не нужно.')
  const complete = 'Без позиции № 10. Товара нет у поставщиков.'
  await expect(notes).toHaveText([complete, complete])
  await expect(page.locator('.payment')).toHaveText('Не оплачен')
  await expect(page.locator('.bill-total strong')).toHaveText('131 786 ₽')
})

test('Повторный выбор того же этапа сохраняет фильтр и строки', async ({ page }) => {
  await page.goto('/')
  for (const [phase, filter, count] of [
    ['Часть товаров подобрана', 'В подборе', 1],
    ['Подбор начат', 'Подобрано', 4],
    ['Подбор завершён', 'Без предложения', 1],
  ] as const) {
    await page.locator('.picker-button').click()
    await page.getByRole('button', { name: new RegExp(phase) }).click()
    const button = page.getByRole('group', { name: 'Фильтр по статусу' })
      .getByRole('button', { name: new RegExp(filter) })
    await button.click()
    await page.locator('.picker-button').click()
    await page.locator('.picker-list [aria-pressed=true]').click()
    await expect(page.locator('.picker-dialog')).toBeHidden()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('tbody tr')).toHaveCount(count)
  }
})

test('Ссылка на проверенный счёт доступна и через минуту', async ({ page }) => {
  await page.clock.install()
  await page.goto('/')
  const first = page.waitForEvent('download')
  await page.locator('.primary').click()
  const invoice = await first
  await page.clock.fastForward(60_000)
  const second = page.waitForEvent('download')
  await page.locator('.primary').click()
  const repeat = await second
  expect(repeat.url()).toBe(invoice.url())
  const original = await readFile('public/invoice-demo.pdf')
  for (const file of [invoice, repeat]) {
    expect((await readFile(await file.path())).equals(original)).toBe(true)
  }
})
