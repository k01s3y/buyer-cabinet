import { useEffect, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, Clock3, Download, FileClock, Info, LoaderCircle, RotateCw } from 'lucide-react'
import { money, order, paymentLabel, positions, type Snapshot } from './order.ts'

declare const __INVOICE_META__: { bytes: number; sha256: string }

const sizeKB = Math.ceil(__INVOICE_META__.bytes / 1024)

class InvalidInvoice extends Error {}
class InvoiceUnavailable extends Error {}

// У заявки один неизменяемый PDF. Сохраняем одну ссылку до выгрузки страницы,
// чтобы браузер мог закончить скачивание после долгого подтверждения.
let invoiceUrl: string | undefined

async function savePdf(signal: AbortSignal) {
  const { filename, number } = order.invoice
  const response = await fetch('/' + filename, { signal })
  if (!response.ok) throw new InvoiceUnavailable()
  const file = await response.blob()
  if (file.size !== __INVOICE_META__.bytes) throw new InvalidInvoice()
  const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  const checksum = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')
  if (signal.aborted) return
  if (checksum !== __INVOICE_META__.sha256) throw new InvalidInvoice()
  const link = document.createElement('a')
  invoiceUrl ??= URL.createObjectURL(file)
  link.href = invoiceUrl
  link.download = 'Счёт-' + number + '.pdf'
  document.body.append(link)
  link.click()
  link.remove()
}

function DownloadButton() {
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'timeout' | 'invalid' | 'unavailable' | 'failed'>('idle')
  const inFlight = useRef<AbortController | null>(null)
  const nextAllowed = useRef(0)
  useEffect(() => () => {
    inFlight.current?.abort()
    inFlight.current = null
  }, [])

  const busy = state === 'loading'
  const error = state === 'timeout' ? 'Счёт не загрузился за 15 секунд. Попробуйте ещё раз.'
    : state === 'invalid' ? 'Получен неверный файл счёта. Попробуйте скачать его ещё раз.'
    : state === 'unavailable' ? 'Счёт временно недоступен на сервере. Попробуйте позже.'
    : state === 'failed' ? 'Не удалось загрузить PDF. Проверьте соединение и попробуйте ещё раз.'
    : ''

  async function download() {
    if (inFlight.current || Date.now() < nextAllowed.current) return
    const request = new AbortController()
    inFlight.current = request
    setState('loading')
    const timer = window.setTimeout(() => request.abort(), 15000)
    try {
      await savePdf(request.signal)
      if (inFlight.current !== request) return
      if (request.signal.aborted) {
        setState('timeout')
        return
      }
      // Случайное двойное нажатие не должно сохранять две копии.
      nextAllowed.current = Date.now() + 700
      setState('done')
    } catch (reason) {
      // Смена этапа снимает запрос без сообщения об ошибке.
      if (inFlight.current !== request) return
      if (request.signal.aborted) setState('timeout')
      else if (reason instanceof InvalidInvoice) setState('invalid')
      else if (reason instanceof InvoiceUnavailable) setState('unavailable')
      else setState('failed')
    } finally {
      window.clearTimeout(timer)
      if (inFlight.current === request) inFlight.current = null
    }
  }
  return (
    <>
      <button className="primary" onClick={download} aria-disabled={busy} aria-busy={busy}>
        {busy ? <LoaderCircle className="spin" size={19} /> : error ? <RotateCw size={18} /> : <Download size={19} />}
        {busy ? 'Загружаем…' : error ? 'Скачать ещё раз' : 'Скачать счёт'}
        <span className="file-format">PDF · {sizeKB} КБ</span>
      </button>
      <p className="sr-only" role="status">{state === 'done' ? 'Счёт передан браузеру для скачивания' : busy ? 'Загрузка счёта' : ''}</p>
      {error && <p className="error" role="alert"><CircleAlert size={16} />{error}</p>}
    </>
  )
}

export function Invoice({ data }: { data: Snapshot }) {
  const n = data.matched.length
  if (!data.issued) {
    return <section className="bill upcoming" aria-label="Счёт">
      <FileClock size={30} />
      <h2>Счёт ещё не выставлен</h2>
      <p>Мы можем выставить счёт на часть товаров ещё во время подбора. Скачать PDF можно будет здесь.</p>
      {n > 0 && <p className="estimate">За {n} {positions(n)} <strong>{money(data.total)}</strong></p>}
    </section>
  }
  const paid = data.payment === 'paid'
  return (
    <section className="bill" aria-labelledby="invoice-heading">
      <div className="bill-head">
        <h2 id="invoice-heading">Счёт № {order.invoice.number}</h2>
        <span className={paid ? 'payment paid' : 'payment'}>
          {paid ? <CircleCheck size={15} /> : <Clock3 size={15} />}
          {paymentLabel(data.payment)}
        </span>
      </div>
      <div className="bill-total">
        <strong>{money(data.total)}</strong>
        <span>за {n} {positions(n)}</span>
        {data.amountNote && <small className="amount-note">{data.amountNote}</small>}
      </div>
      <DownloadButton />
      {data.example === 'complete' && data.remaining[0] && <p className="footnote">
        В PDF позиция № {data.remaining[0].id} ещё в подборе. Счёт выставили до ответа поставщиков.
      </p>}
      <p className="note"><Info size={15} />Учебный счёт. Оплачивать не нужно.</p>
    </section>
  )
}
