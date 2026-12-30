import { ArrowDown, Check } from 'lucide-react'
import { steps, type Example, type Snapshot } from './order.ts'

function Diagram() {
  return (
    <div className="diagram" aria-hidden="true">
      <img width="260" height="260" src="/tee.webp" alt="" />
      <svg viewBox="0 0 340 260" fill="none">
        <g className="guides">
          <path d="M75 272 218 -35M152 143l208 -58" strokeDasharray="9 4 2 4" />
          <path d="M40 190h10m-5-5v10M277 48h10m-5-5v10M190 224h10m-5-5v10" />
        </g>
        <g className="leaders">
          <path d="M21 88H96l34 22M312 179h-58l-33-46" />
          <circle cx="130" cy="110" r="3" /><circle cx="221" cy="133" r="3" />
        </g>
        <text x="21" y="81">DN 160</text>
        <text x="263" y="172">DN 110</text>
      </svg>
    </div>
  )
}

export function Progress({ data, onInspect }: { data: Snapshot; onInspect: () => void }) {
  const { example, step, matched, items, remaining } = data
  const heading: Record<Example, string> = {
    received: 'Получили вашу заявку',
    picking: 'Подбираем товары',
    partial: `Подобрали ${matched.length} из ${items.length} позиций`,
    complete: 'Предложение готово',
  }
  const body: Record<Example, string> = {
    received: 'Проверим все позиции и начнём искать товары у поставщиков. От вас пока ничего не требуется.',
    picking: `Нашли товары для ${matched.length} из ${items.length} позиций. Уточняем остальные цены и сроки. Дождитесь предложения.`,
    partial: `Ищем тройник DN160/110 45°. В счёт он не входит. После подбора сумма заявки может измениться. Пока ничего делать не нужно.`,
    complete: 'Тройника DN160/110 45° нет у поставщиков. Проверьте остальные позиции. Сумма счёта не изменилась.',
  }
  return (
    <section className="progress" aria-label="Обработка заявки">
      <Diagram />
      <ol className="steps" aria-label="Этапы обработки">
        {steps.map((label, index) => {
          const done = index < step || step === steps.length - 1
          return (
            <li key={label} className={done ? 'finished' : index === step ? 'current' : 'future'}
              aria-current={index === step ? 'step' : undefined}>
              <span className="node">{done && <Check size={12} strokeWidth={3} />}</span>
              <span>{label}{index < step && <span className="sr-only">, пройдено</span>}</span>
            </li>
          )
        })}
      </ol>
      <h2>{heading[example]}</h2>
      <p>{body[example]}</p>
      <button className="inline-action" onClick={onInspect}>
        {example === 'partial' && remaining.length === 1 ? 'Показать позицию в подборе' : 'К составу заявки'}
        <ArrowDown size={16} />
      </button>
    </section>
  )
}
