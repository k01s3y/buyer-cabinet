import { useRef, useState } from 'react'
import { CircleAlert, Clock3, Download, FileClock, Info, LoaderCircle, RotateCw } from 'lucide-react'
import { money, order, positions, type Snapshot } from './order.ts'

async function savePdf() {
  const { filename, number } = order.invoice
  const response = await fetch('/' + filename, { signal: AbortSignal.timeout(15000) })
  if (!response.ok) throw new Error('Счёт недоступен')
  const file = await response.blob()
  // Статический хостинг может вернуть страницу с кодом 200 вместо PDF.
  if (await file.slice(0, 5).text() !== '%PDF-' || !(await file.slice(-1024).text()).includes('%%EOF')) {
    throw new Error('Неверный формат счёта')
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = 'Счёт-' + number + '.pdf'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

function DownloadButton() {
  const [state, setState] = useState<'idle' | 'loading' | 'failed' | 'done'>('idle')
  const inFlight = useRef(false)
  const busy = state === 'loading'
  const failed = state === 'failed'
  async function download() {
    if (inFlight.current) return
    inFlight.current = true
    setState('loading')
    try {
      await savePdf()
      setState('done')
      // Не запускать второе сохранение по случайному двойному клику.
      window.setTimeout(() => { inFlight.current = false }, 700)
    } catch {
      inFlight.current = false
      setState('failed')
    }
  }
  return (
    <>
      <button className="primary" onClick={download} aria-disabled={busy} aria-busy={busy}>
        {busy ? <LoaderCircle className="spin" size={19} /> : failed ? <RotateCw size={18} /> : <Download size={19} />}
        {busy ? 'Загружаем…' : failed ? 'Скачать ещё раз' : 'Скачать счёт'}
        <span className="file-format">PDF · 78 КБ</span>
      </button>
      <p className="sr-only" role="status">{state === 'done' ? 'Счёт передан браузеру для скачивания' : busy ? 'Загрузка счёта' : ''}</p>
      {failed && <p className="error" role="alert"><CircleAlert size={16} />Не удалось загрузить PDF. Проверьте соединение и попробуйте ещё раз.</p>}
    </>
  )
}

export function Invoice({ data }: { data: Snapshot }) {
  const n = data.matched.length
  if (!data.issued) {
    return <section className="bill upcoming" aria-label="Счёт">
      <FileClock size={30} />
      <h2>Счёт ещё не выставлен</h2>
      <p>Когда подготовим предложение, здесь появится счёт в PDF.</p>
      {n > 0 && <p className="estimate">За {n} {positions(n)} <strong>{money(data.total)}</strong></p>}
    </section>
  }
  return (
    <section className="bill" aria-labelledby="invoice-heading">
      <div className="bill-head">
        <h2 id="invoice-heading">Счёт № {order.invoice.number}</h2>
        <span className="payment"><Clock3 size={15} />{data.payment === 'unpaid' ? 'Не оплачен' : 'Оплачен'}</span>
      </div>
      <div className="bill-total">
        <strong>{money(data.total)}</strong>
        <span>за {n} {positions(n)}</span>
      </div>
      <DownloadButton />
      <p className="note"><Info size={15} />Учебный счёт. Оплачивать не нужно.</p>
    </section>
  )
}
