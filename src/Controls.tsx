import { useId, useRef } from 'react'
import { Building2, Check, ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { examples, order, type Example } from './order.ts'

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
        <button className="payer" aria-haspopup="dialog" onClick={() => payerDialog.current?.showModal()}>
          <Building2 size={19} />
          <span className="org">{payer.name}</span>
          <span className="details-label">Реквизиты</span>
        </button>
        <dialog ref={payerDialog} aria-labelledby="payer-title"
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
  received: 'Все 10 позиций в очереди',
  picking: 'Подобраны первые 4 позиции',
  partial: 'Исходные данные · 9 из 10 в счёте',
  complete: 'Пример · одного товара нет',
}

export function DemoPicker({ value, onChange }: { value: Example; onChange: (value: Example) => void }) {
  const popup = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  return (
    <div className="picker">
      <button ref={trigger} className="picker-button" popoverTarget={popup} aria-label="Демо · Сменить этап">
        <SlidersHorizontal size={16} /><span>Демо<span className="picker-action"> · Сменить этап</span></span>
        <ChevronDown size={16} />
      </button>
      <div id={popup} className="picker-list" ref={panel} popover="auto"
        role="group" aria-label="Этапы заявки">
        <p>Этапы заявки в демо</p>
        {(Object.keys(examples) as Example[]).map(key =>
          <button key={key} aria-pressed={key === value} onClick={() => {
            panel.current?.hidePopover()
            trigger.current?.focus()
            onChange(key)
          }}>
            <span>{examples[key].label}<small>{descriptions[key]}</small></span>
            {key === value && <Check size={18} />}
          </button>
        )}
      </div>
    </div>
  )
}
