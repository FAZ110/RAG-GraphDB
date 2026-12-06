import type { KeyboardEvent, PointerEvent } from 'react'
import { cn } from '@/lib/utils'
import type { PulseDay } from './days'

interface Props {
  label: string
  days: PulseDay[]
  count: (day: PulseDay) => number
  active: number | null
  onActive: (index: number | null) => void
}

export function DayBars({ label, days, count, active, onActive }: Props) {
  const most = Math.max(1, ...days.map(count))
  const last = days.length - 1

  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const index = Math.floor(((event.clientX - box.left) / box.width) * days.length)
    onActive(Math.min(last, Math.max(0, index)))
  }

  const step = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 }
    if (event.key === 'Home') onActive(0)
    else if (event.key === 'End') onActive(last)
    else if (event.key === 'Escape') onActive(null)
    else if (event.key in moves)
      onActive(Math.min(last, Math.max(0, (active ?? last) + moves[event.key])))
    else return
    event.preventDefault()
  }

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={`${label}, dzień po dniu. Strzałki wybierają dzień.`}
      className="flex cursor-crosshair touch-pan-y items-center self-stretch outline-none focus-visible:ring-2 focus-visible:ring-fg-inverse focus-visible:ring-offset-4 focus-visible:ring-offset-surface-inverse"
      onPointerMove={pick}
      onPointerDown={pick}
      onPointerLeave={() => onActive(null)}
      onFocus={() => onActive(active ?? last)}
      onBlur={() => onActive(null)}
      onKeyDown={step}
    >
      <div className="flex h-10 w-full items-end gap-[3px]">
        {days.map((d, i) => {
          const n = count(d)
          return (
            <span
              key={d.key}
              className={cn(
                'flex-1 transition-[background-color,opacity] duration-150',
                i === last ? 'bg-(--figure-on-inverse)' : 'bg-fg-subtle',
                i === active && i !== last && 'bg-fg-inverse',
                active !== null && i !== active && 'opacity-40'
              )}
              style={{ height: n === 0 ? 2 : `${Math.max(8, (n / most) * 100)}%` }}
            />
          )
        })}
      </div>
    </div>
  )
}
