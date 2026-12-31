import { useRef } from 'react'
import { Building2, Check, ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { examples, firstOfferCount, order, type Example } from './order.ts'

export function Header() {
  const payerDialog = useRef<HTMLDialogElement>(null)
  const { payer } = order
  return (
    <header className="top">
      <div className="wrap header-inner">
        <div className="identity">
          <span className="brand"><img src="/mark.svg" alt="" width="34" height="34" />Поток</span>
          <span className="context">Кабинет покупателя</span>
        </div>
        <button className="payer" aria-haspopup="dialog" onClick={e => {
          e.currentTarget.focus({ preventScroll: true })
          payerDialog.current?.showModal()
        }}>
          <Building2 size={19} />
          <span className="org">{payer.name}</span>
          <span className="details-label">Реквизиты</span>
        </button>
        <dialog className="payer-dialog" ref={payerDialog} aria-labelledby="payer-title"
          onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
          <div className="dialog-inner">
            <div className="dialog-head">
              <h2 id="payer-title">Реквизиты плательщика</h2>
              <button className="close" aria-label="Закрыть" onClick={() => payerDialog.current?.close()}><X /></button>
            </div>
            <p className="company">{payer.name}</p>
            <dl>
              <div><dt>ИНН</dt><dd>{payer.inn}</dd></div>
              <div><dt>КПП</dt><dd>{payer.kpp}</dd></div>
              <div><dt>Адрес</dt><dd>{payer.address}</dd></div>
              <div><dt>Эл. почта</dt><dd>{payer.email}</dd></div>
            </dl>
            <p className="note">Реквизиты вымышлены. Не используйте их для платежей.</p>
          </div>
        </dialog>
      </div>
    </header>
  )
}

const descriptions: Record<Example, string> = {
  received: `В очереди на подбор · ${order.items.length} из ${order.items.length}`,
  picking: `Есть цены · ${firstOfferCount} из ${order.items.length}`,
  partial: `Исходные данные · ${order.processedCount} из ${order.items.length} в счёте`,
  complete: 'Пример · получены все ответы',
}

export function DemoPicker({ value, onChange }: { value: Example; onChange: (value: Example) => void }) {
  const panel = useRef<HTMLDialogElement>(null)
  return (
    <div className="picker">
      <button className="picker-button" aria-haspopup="dialog" aria-label="Демо · Сменить этап"
        onClick={e => {
          // Диалог сам вернёт фокус на открывшую его кнопку.
          e.currentTarget.focus({ preventScroll: true })
          panel.current?.showModal()
        }}>
        <SlidersHorizontal size={16} /><span>Демо<span className="picker-action"> · Сменить этап</span></span>
        <ChevronDown size={16} />
      </button>
      <dialog className="picker-dialog" ref={panel} aria-labelledby="picker-title"
        onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        <div className="picker-content">
          <div className="dialog-head">
            <h2 id="picker-title">Этапы заявки в демо</h2>
            <button className="close" aria-label="Закрыть выбор этапа" onClick={() => panel.current?.close()}><X /></button>
          </div>
          <div className="picker-list">
            {(Object.keys(examples) as Example[]).map(key =>
              <button key={key} aria-pressed={key === value} onClick={() => {
                panel.current?.close()
                if (key !== value) onChange(key)
              }}>
                <span>{examples[key].label}<small>{descriptions[key]}</small></span>
                {key === value && <Check size={18} />}
              </button>
            )}
          </div>
        </div>
      </dialog>
    </div>
  )
}
