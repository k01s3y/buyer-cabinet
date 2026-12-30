import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { order, money, paymentLabel, snapshot, sum } from '../src/order.ts'

test('Количество × цена совпадает с каждой строкой и итогом учебной заявки', () => {
  const view = snapshot('partial')
  assert.equal(order.number, '853933')
  assert.equal(order.totalCount, 10)
  assert.equal(view.items.length, order.totalCount)
  assert.equal(view.matched.length, order.processedCount)
  assert.equal(view.matched.length, 9)
  assert.equal(new Set(view.items.map(item => item.id)).size, 10)
  const rubles = [16304, 28960, 4920, 4550, 5880, 3710, 1520, 48700, 17242]
  assert.deepEqual(view.matched.map(row => row.quantity * row.unitPriceKopecks), rubles.map(r => r * 100))
  assert.equal(view.total, 13178600)
  assert.equal(view.total, order.totalKopecks)
  assert.equal(view.payment, 'unpaid')
  assert.equal(view.remaining.length, 1)
  assert.deepEqual(view.remaining[0], {
    id: 10, clientName: 'Тройник DN160/110 45°', quantity: 4, unit: 'шт.',
    supplierName: null, supplierSku: null, shippingEta: null, status: 'pending',
    lineTotalKopecks: null, unitPriceKopecks: null,
  })
})

test('Цена 0, копейки и отсутствие предложения имеют разный смысл', () => {
  const item = order.items[0]
  assert.equal(money(0), '0 ₽')
  assert.equal(money(862100), '8 621 ₽')
  assert.equal(money(13178600), '131 786 ₽')
  assert.equal(money(120050), '1 200,50 ₽')
  assert.equal(sum([{ ...item, unitPriceKopecks: 0, lineTotalKopecks: 0 }]), 0)
  assert.equal(sum([{ ...item, unitPriceKopecks: 103, lineTotalKopecks: 824 }]), 824)
  assert.throws(() => sum([{...item, unitPriceKopecks: null}]), /позиции № 1/)
  assert.throws(() => sum([{...item, lineTotalKopecks: 12}]), /позиции № 1/)
  assert.throws(() => sum([{...item, quantity: -1}]), /позиции № 1/)
})

test('Состояния не меняют исходные данные и не имитируют оплату', () => {
  const original = structuredClone(order)
  const expected = [
    ['received', 0, 0, null], ['picking', 4, 5473400, null],
    ['partial', 9, 13178600, 'unpaid'], ['complete', 9, 13178600, 'unpaid'],
  ]
  for (const [phase, count, price, payment] of expected) {
    const view = snapshot(phase)
    assert.equal(view.matched.length, count)
    assert.equal(view.total, price)
    assert.equal(view.payment, payment)
    assert.equal(view.issued, payment !== null)
    for (const row of view.remaining) {
      assert.equal(row.status, phase === 'complete' ? 'unavailable' : 'pending')
      assert.equal(row.supplierName, null)
      assert.equal(row.lineTotalKopecks, null)
      assert.equal(row.shippingEta, null)
    }
  }
  assert.deepEqual(order, original)
  assert.deepEqual(snapshot('partial').items, original.items)
})

test('В сборку попадает исходный учебный счёт', () => {
  const bytes = readFileSync(new URL('../public/' + order.invoice.filename, import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    '2ef1a0789df8505bd1e3615409a79b0af3f1978f07ba7931021730a383d8c7fd')
})

test('Только подтверждённая оплата даёт статус «Оплачен»', () => {
  assert.equal(paymentLabel('paid'), 'Оплачен')
  assert.equal(paymentLabel('unpaid'), 'Не оплачен')
  for (const value of ['pending', 'partial', 'cancelled', 'unknown', '', null, undefined, true]) {
    assert.equal(paymentLabel(value), 'Статус оплаты уточняется')
  }
})

test('Пояснение к сумме зависит от результата поиска и номера строки', () => {
  const view = snapshot('partial')
  assert.equal(view.amountNote, 'Без позиции № ' + view.remaining[0].id + '. Её цена пока неизвестна.')
  assert.equal(snapshot('complete').amountNote, 'Без позиции № 10. Товара нет у поставщиков.')
  assert.equal(snapshot('picking').amountNote, 'Учтены только позиции с известной ценой.')
})
