import { useState } from 'react'
import { pluralForm } from '@/components/Spaces/spaceText'
import type { SpacePulse } from '@/types/home'
import { DayBars } from './DayBars'
import type { PulseDay } from './days'

const EDITED_FORMS = { one: 'edytowana', few: 'edytowane', many: 'edytowanych' }
const dayFormat = new Intl.DateTimeFormat('pl-PL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const todayFormat = new Intl.DateTimeFormat('pl-PL', {
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})

const added = (n: number): [string, string] => [`+${n.toLocaleString('pl-PL')}`, '']
const edited = (n: number): [string, string] => [`${n}`, pluralForm(n, EDITED_FORMS)]

interface Metric {
  label: string
  value: number
  sinceVisit: number
  count: (day: PulseDay) => number
  phrase: (n: number) => [figure: string, word: string]
}

interface RowProps extends Metric {
  days: PulseDay[]
  active: number | null
  onActive: (index: number | null) => void
}

function Row({ label, value, sinceVisit, count, phrase, days, active, onActive }: RowProps) {
  const onDay = active === null ? null : count(days[active])
  const shown = onDay ?? sinceVisit
  const tail = onDay === null ? 'od ostatniej wizyty' : 'tego dnia'
  const [figure, word] = phrase(shown)
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(7rem,45%)] items-center gap-6 border-t border-fg-soft/60 px-8 first:border-t-0">
      <div className="min-w-0">
        <p className="mb-1 text-sm text-fg-inverse-muted">{label}</p>
        <p className="text-figure leading-none text-fg-inverse tabular-nums">
          {value.toLocaleString('pl-PL')}
        </p>
        <p className="mt-1.5 text-sm text-fg-inverse-muted sm:truncate">
          {shown > 0 ? (
            <>
              <span className="font-semibold text-(--figure-on-inverse) tabular-nums">
                {figure}
              </span>{' '}
              {word && `${word} `}
              {tail}
            </>
          ) : onDay === null ? (
            'bez zmian'
          ) : (
            'bez zmian tego dnia'
          )}
        </p>
      </div>
      <DayBars label={label} days={days} count={count} active={active} onActive={onActive} />
    </div>
  )
}

export function Totals({ pulse, days }: { pulse: SpacePulse; days: PulseDay[] }) {
  const [active, setActive] = useState<number | null>(null)
  const metrics: Metric[] = [
    {
      label: 'Artykuły',
      value: pulse.articles,
      sinceVisit: pulse.new_articles,
      count: (d) => d.articles,
      phrase: added,
    },
    {
      label: 'Encje',
      value: pulse.entities,
      sinceVisit: pulse.new_entities,
      count: (d) => d.entities,
      phrase: added,
    },
    {
      label: 'Analizy',
      value: pulse.analyses,
      sinceVisit: pulse.edited_analyses,
      count: (d) => d.analyses,
      phrase: edited,
    },
  ]
  const chosen = active === null ? null : days[active]

  return (
    <section aria-labelledby="totals-title" className="flex h-full min-h-0 flex-col pb-6">
      <div className="flex items-center justify-between px-8 py-5 text-sm text-fg-inverse-muted">
        <h2 id="totals-title" className="font-semibold text-fg-inverse">
          Przestrzeń w liczbach
        </h2>
        <span aria-live="polite" className={chosen ? 'text-fg-inverse' : undefined}>
          {chosen
            ? active === days.length - 1
              ? `dziś, ${todayFormat.format(chosen.date)}`
              : dayFormat.format(chosen.date)
            : 'ostatnie 14 dni'}
        </span>
      </div>
      {metrics.map((metric) => (
        <Row key={metric.label} {...metric} days={days} active={active} onActive={setActive} />
      ))}
    </section>
  )
}
