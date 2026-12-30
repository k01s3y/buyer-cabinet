import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUp } from 'lucide-react'
import { Header, DemoPicker } from './Controls'
import { Progress } from './Progress'
import { Invoice } from './Invoice'
import { Items } from './Items'
import { order, snapshot, examples, type Filter, type Example } from './order.ts'
import '@fontsource-variable/golos-text'
import './styles.css'

function App() {
  const [example, setExample] = useState<Example>('partial')
  const [filter, setFilter] = useState<Filter>('all')
  const data = snapshot(example)

  function inspect() {
    setFilter(example === 'partial' ? 'pending' : 'all')
    document.getElementById('items-title')?.focus({ preventScroll: true })
    document.querySelector('.composition')?.scrollIntoView({ block: 'start' })
  }

  return (
    <>
      <Header />
      <main className="wrap">
        <div className="page-title">
          <div>
            <h1 id="page-title" tabIndex={-1}>Заявка № {order.number}</h1>
            <p className="mobile-payer">{order.payer.name}</p>
          </div>
          <DemoPicker value={example} onChange={(next) => {
            setFilter('all')
            setExample(next)
          }} />
        </div>
        <div className="summary">
          <Progress data={data} onInspect={inspect} />
          <Invoice key={example} data={data} />
        </div>
        <p role="status" className="sr-only">
          {examples[example].label}. Подобрано {data.matched.length} из {data.items.length}.{' '}
          {filter === 'all' ? 'Показаны все позиции' : filter === 'matched'
            ? 'Только подобранные товары' : filter === 'pending'
            ? 'Только позиции в подборе' : 'Только позиции без предложения'}
        </p>
        <Items data={data} filter={filter} onFilter={setFilter} />
      </main>
      <footer className="wrap">
        <span>Демо · Данные и документы учебные</span>
        <a href="#page-title">Наверх <ArrowUp size={15} /></a>
      </footer>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
