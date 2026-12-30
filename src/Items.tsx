import { Clock3, CircleMinus } from 'lucide-react'
import { money, positions, type Filter, type Item, type Snapshot } from './order.ts'

function productName(name: string) {
  return name.replace(/(\d) (м|мм|45°|87°)$/, '$1\u00a0$2')
}

function ItemRow({ row }: { row: Item }) {
  const pending = row.status === 'pending'
  const matched = row.status === 'matched'
  const eta = row.shippingEta?.replace(/(\d)-(\d)/, '$1–$2')
    .replace(' после оплаты', '')
  return (
    <tr className={matched ? '' : 'not-matched'} data-item={row.id}>
      <td className="index">{row.id}</td>
      <th className="requested" scope="row">
        <span className="mobile-label" aria-hidden="true">В заявке</span>{productName(row.clientName)}
      </th>
      <td className="suggested">
        {matched ? <>
          <span className="mobile-label">Предложение поставщика</span>
          <span>{row.supplierName && productName(row.supplierName)}</span>
          <small>{row.supplierSku}</small>
        </> : <>
          <span className="no-match">
            {pending ? <Clock3 size={15} /> : <CircleMinus size={15} />}
            {pending ? 'Ожидает подбора' : 'Нет предложения'}
          </span>
          <small>{pending ? 'Цена и срок пока неизвестны' : 'Поставщик не нашёл товар'}</small>
        </>}
      </td>
      <td className="number quantity"><span className="mobile-label">Кол-во</span>{row.quantity} {row.unit}</td>
      {matched && row.unitPriceKopecks != null && row.lineTotalKopecks != null ? <>
        <td className="number price"><span className="mobile-label">Цена за шт.</span>{money(row.unitPriceKopecks)}</td>
        <td className="number subtotal"><span className="mobile-label">Сумма</span>{money(row.lineTotalKopecks)}</td>
        <td className="eta">
          <span className="mobile-label">Отгрузка после оплаты</span>
          <span>{eta ?? 'Уточняем'}</span>
        </td>
      </> : <td className="omitted" colSpan={3}>Не входит в итог</td>}
    </tr>
  )
}

type ItemsProps = { data: Snapshot; filter: Filter; onFilter: (filter: Filter) => void }
export function Items({ data, filter, onFilter }: ItemsProps) {
  const { items, remaining, matched, example, total } = data
  const done = example === 'complete'
  const subset = filter === 'all' ? items : filter === 'matched' ? matched : remaining
  const options: [Filter, string, number][] = [
    ['all', 'Все', items.length],
    ['matched', 'Подобрано', matched.length],
    [done ? 'unavailable' : 'pending', done ? 'Без предложения' : 'В подборе', remaining.length],
  ]
  return (
    <section className="composition" aria-labelledby="items-title">
      <div className="toolbar">
        <h2 id="items-title" tabIndex={-1}>Состав заявки</h2>
        {matched.length > 0 && <div role="group" className="filters" aria-label="Фильтр по статусу">
          {options.map(([id, label, count]) =>
            <button key={id} aria-pressed={filter === id} onClick={() => onFilter(id)}>
              {label} <span>{count}</span>
            </button>
          )}
        </div>}
      </div>
      <div className="table-frame">
        <table aria-labelledby="items-title" className={example === 'received' ? 'receipt' : undefined}>
          <colgroup>
            <col className="col-index" /><col className="col-request" /><col />
            <col className="col-qty" /><col className="col-price" /><col className="col-total" /><col className="col-eta" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className="index">№</th>
              <th scope="col">Ваша заявка</th>
              <th scope="col">{example === 'received' ? 'Статус' : 'Предложение поставщика'}</th>
              <th scope="col" className="number">Кол-во</th>
              <th scope="col" className="number">Цена за шт.</th>
              <th scope="col" className="number">Сумма</th>
              <th scope="col" className="eta">Отгрузка <span>после оплаты</span></th>
            </tr>
          </thead>
          <tbody>{subset.map(row => <ItemRow key={row.id} row={row} />)}</tbody>
        </table>
        <div className="totals">
          {(filter === 'pending' || filter === 'unavailable')
            ? <button className="inline-action" onClick={() => {
              onFilter('all')
              document.getElementById('items-title')?.focus()
            }}>Показать все позиции</button>
            : matched.length > 0
            ? <>
              <span>Итого за {matched.length} {positions(matched.length)}</span>
              <strong>{money(total)}</strong>
              {data.amountNote && <span className="amount-note">{data.amountNote}</span>}
            </>
            : <span>Итог появится после подбора товаров</span>}
        </div>
      </div>
    </section>
  )
}
