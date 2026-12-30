import source from './data/order.json' with { type: 'json' }

export type Item = typeof source.items[number]
export const order = source
// В промежуточном примере поставщики ответили только по началу списка.
export const firstOfferCount = Math.min(4, order.processedCount)
export const steps = ['Принята', 'Подбор', 'Предложение'] as const
export const examples = {
  received: { label: 'Заявка принята', step: 0 },
  picking: { label: 'Подбор начат', step: 1 },
  partial: { label: 'Часть товаров подобрана', step: 1 },
  complete: { label: 'Подбор завершён', step: 2 },
} as const
export type Example = keyof typeof examples
export type Filter = 'all' | 'matched' | 'pending' | 'unavailable'

const rub = new Intl.NumberFormat('ru-RU', {
  currency: 'RUB', style: 'currency', useGrouping: 'always', maximumFractionDigits: 0,
})
const rubWithKopecks = new Intl.NumberFormat('ru-RU', { currency: 'RUB', style: 'currency', useGrouping: 'always' })
export function money(kopecks: number): string {
  return (kopecks % 100 ? rubWithKopecks : rub).format(kopecks / 100)
}

export function positions(n: number) {
  if (n % 100 >= 11 && n % 100 <= 14) return 'позиций'
  if (n % 10 === 1) return 'позицию'
  if (n % 10 >= 2 && n % 10 <= 4) return 'позиции'
  return 'позиций'
}

export function paymentLabel(status: unknown) {
  switch (status) {
    case 'paid': return 'Оплачен'
    case 'unpaid': return 'Не оплачен'
    default: return 'Статус оплаты уточняется'
  }
}

function exclusionNote(remaining: Item[], example: Example) {
  const [item] = remaining
  if (!item) return ''
  if (remaining.length > 1) return 'Учтены только позиции с известной ценой.'
  const reason = example === 'complete' ? 'Товара нет у поставщиков.' : 'Её цена пока неизвестна.'
  return `Без позиции № ${item.id}. ${reason}`
}

export function sum(items: readonly Item[]) {
  // У строки без предложения нет цены. Нулевая цена, если задана, допустима.
  let total = 0
  for (const row of items) {
    if (row.status !== 'matched') continue
    const price = row.unitPriceKopecks
    if (price == null || price < 0 || !Number.isSafeInteger(price) ||
        !Number.isSafeInteger(row.quantity) || row.quantity <= 0 ||
        price * row.quantity !== row.lineTotalKopecks) {
      throw new Error(`Проверьте цену, количество и сумму позиции № ${row.id}`)
    }
    total += price * row.quantity
  }
  if (!Number.isSafeInteger(total)) throw new Error('Проверьте сумму заявки')
  return total
}

// Снимки показывают одну заявку в разные моменты. Исходный JSON не меняется.
export function snapshot(example: Example) {
  const { step } = examples[example]
  const limit = { received: 0, picking: firstOfferCount, partial: order.processedCount, complete: order.processedCount }
  const visibleOffers = order.items.filter(row => row.status === 'matched').slice(0, limit[example])
  const items = order.items.map((row) => {
    if (visibleOffers.includes(row)) return row
    return {
      ...row,
      status: example === 'complete' ? 'unavailable' : 'pending',
      supplierName: null, supplierSku: null, shippingEta: null,
      unitPriceKopecks: null, lineTotalKopecks: null,
    }
  })
  const matched = items.filter(row => row.status === 'matched')
  const remaining = items.filter(row => row.status !== 'matched')
  const issued = example === 'partial' || example === 'complete'
  return {
    items, example, step, matched, remaining, issued, total: sum(items),
    amountNote: exclusionNote(remaining, example),
    payment: issued ? order.paymentStatus : null,
  }
}
export type Snapshot = ReturnType<typeof snapshot>
