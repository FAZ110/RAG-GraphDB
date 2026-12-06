import { Select } from '@/components/deck'
import type { ReasoningEffort } from '@/types'

const DEFAULT = 'default'

const OPTIONS = [
  { value: DEFAULT, label: 'Domyślne', hint: 'Decyduje model' },
  { value: 'low', label: 'Niskie', hint: 'Najszybciej i najtaniej' },
  { value: 'medium', label: 'Średnie' },
  { value: 'high', label: 'Wysokie', hint: 'Najdokładniej, ale wolniej i drożej' },
] as const

interface Props {
  value: ReasoningEffort | null
  onChange: (value: ReasoningEffort | null) => void
}

export function ReasoningSelect({ value, onChange }: Props) {
  return (
    <div className="text-xs font-medium text-fg-muted">
      Rozumowanie
      <Select
        label="Rozumowanie"
        options={OPTIONS}
        value={value ?? DEFAULT}
        onChange={(next) => onChange(next === DEFAULT ? null : next)}
        className="mt-1 w-full"
      />
      <span className="mt-1 block font-normal text-fg-subtle">
        Tylko dla modeli rozumujących, np. GPT-5. Zwykły model odrzuci inne ustawienie niż domyślne.
      </span>
    </div>
  )
}
