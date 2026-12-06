import type { ActivityDay } from '@/types/home'

export const PULSE_DAYS = 14
const DAY_MS = 24 * 60 * 60 * 1000

export interface PulseDay {
  key: string
  date: Date
  articles: number
  entities: number
  analyses: number
}

const dayKey = (date: Date) => date.toISOString().slice(0, 10)

export function lastDays(activity: ActivityDay[], now: Date): PulseDay[] {
  const byDay = new Map(activity.map((d) => [d.day, d]))
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Array.from({ length: PULSE_DAYS }, (_, i) => {
    const date = new Date(today - (PULSE_DAYS - 1 - i) * DAY_MS)
    const day = byDay.get(dayKey(date))
    return {
      key: dayKey(date),
      date,
      articles: day?.articles ?? 0,
      entities: day?.entities ?? 0,
      analyses: day?.analyses ?? 0,
    }
  })
}
