import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('Адаптация таблицы, сводки и переключателя', async ({ page }, testInfo) => {
  const widths = testInfo.project.name === 'phone'
    ? [320, 360, 390, 430, 510, 560, 680, 720]
    : [768, 799, 800, 900, 960, 961, 1024, 1100, 1152, 1241, 1280, 1440, 1920]
  await page.goto('/')
  await page.getByText('Состав заявки').waitFor()
  await page.evaluate(() => document.fonts.ready)
  const issues = []
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 })
    const errors = await page.evaluate(() => {
      const collisions: string[] = []
      const checkWidth = ['html', '.progress', '.bill', 'tr', 'td', 'th', '.steps', 'button', '.filters']
      document.querySelectorAll<HTMLElement>(checkWidth.join(',')).forEach(node => {
        if (node.clientWidth && node.scrollWidth > node.clientWidth + 2 && !node.closest('thead')) {
          collisions.push(node.className || node.tagName)
        }
      })
      return collisions
    })
    if (errors.length) issues.push({width, errors})
    if (process.env.CAPTURE) {
      await page.screenshot({path: testInfo.outputPath(width + '.png'), fullPage:true})
    }
    await page.locator('.picker-button').click()
    const menu = page.locator('.picker-dialog')
    await expect(menu).toBeVisible()
    const box = await menu.boundingBox()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1)
    await page.keyboard.press('Escape')
  }
  expect(issues).toEqual([])
})

test('На первом экране телефона видны статус, сумма и скачивание', async ({ page }, info) => {
  const sizes: [number, number][] = info.project.name === 'phone'
    ? [[375, 667], [390, 844], [568, 320], [667, 375], [844, 390]]
    : [[800, 360], [896, 414], [960, 440]]
  await page.goto('/')
  await page.locator('.primary').waitFor()
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    for (const selector of ['.progress p', '.bill-total', '.primary']) {
      await expect(page.locator(selector), width + '×' + height + ' ' + selector)
        .toBeInViewport({ ratio: 1, timeout: 2000 })
    }
  }
})

test('Нет автоматических нарушений WCAG A и AA на основной странице', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Состав заявки').waitFor()
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  const issues = results.violations.map(({ id, nodes }) => ({
    id, examples: nodes.slice(0, 3).map(n => [n.target, n.failureSummary]),
  }))
  expect(issues).toEqual([])
})

test('Увеличение текста до 200% и длинное название без потери действий', async ({ page }, testInfo) => {
  await page.goto('/')
  const title = page.locator('tbody .requested').first()
  await title.waitFor()
  await title.evaluate(el => el.append(' · ' + 'ДлинноеНаименование'.repeat(8)))
  await page.locator('html').evaluate(node => { node.style.fontSize = '200%' })
  await expect(page.locator('html')).toHaveCSS('font-size', '32px')
  const widths = testInfo.project.name === 'phone' ? [320, 390] : [800, 1024, 1440]
  const issues = []
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 })
    const errors = await page.evaluate(() => Array.from(
      document.querySelectorAll<HTMLElement>('html, header, .progress, .steps, .payment, .bill, tr, td, .requested, button, .filters')
    ).filter(node => node.clientWidth && node.scrollWidth > node.clientWidth + 2 && !node.closest('thead'))
      .map(node => node.className || node.tagName))
    if (errors.length) issues.push({width, errors: [...new Set(errors)]})
    if (process.env.CAPTURE) await page.screenshot({path: testInfo.outputPath(width + '-zoom.png')})
    await page.getByRole('button', { name: /Демо/ }).click()
    await expect(page.locator('.picker-list')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.primary')).toBeVisible()
  }
  expect(issues).toEqual([])
})

test('Увеличенные интервалы текста сохраняют целыми названия этапов и суммы', async ({ page }, info) => {
  const spacing = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-block-end:2em!important}'
  await page.route('**/assets/*.css', async route => {
    const response = await route.fetch()
    await route.fulfill({ response, body: await response.text() + '\n' + spacing })
  })
  await page.goto('/')
  await page.locator('.steps').waitFor()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.progress p')).not.toHaveCSS('word-spacing', 'normal')
  const widths = info.project.name === 'phone' ? [320, 560, 568, 640] : [799, 820, 844]
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 })
    const errors = await page.evaluate(() => {
      const failures: string[] = []
      const steps = document.querySelector<HTMLElement>('.steps')!
      if (steps.scrollWidth > steps.clientWidth + 1) failures.push('Этапы выходят за границу')
      const range = document.createRange()
      for (const element of document.querySelectorAll('.steps li > span:last-child, .subtotal')) {
        const value = element.matches('.subtotal') ? element.lastChild! : element.firstChild!
        range.selectNodeContents(value)
        if (range.getClientRects().length > 1) failures.push(value.textContent!)
      }
      return failures
    })
    expect(errors, 'Ширина ' + width).toEqual([])
  }
})

test('Окна демо и реквизитов помещаются на экране', async ({ page }, testInfo) => {
  await page.goto('/')
  for (const [label, selector] of [[/Демо/, '.picker-dialog'], [/Реквизиты/, '.payer-dialog']] as const) {
    await page.getByRole('button', { name: label }).click()
    const popup = page.locator(selector)
    await expect(popup).toBeVisible()
    const box = await popup.boundingBox()
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height + 1)
    if (process.env.CAPTURE) await page.screenshot({path: testInfo.outputPath(selector + '.png')})
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect(results.violations.map(v => v.id)).toEqual([])
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: label })).toBeFocused()
  }
})
