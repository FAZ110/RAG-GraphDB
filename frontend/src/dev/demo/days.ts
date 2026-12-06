const DAY_MS = 24 * 60 * 60 * 1000

export function at(days: number, hour = 12, minute = 0): string {
  const d = new Date(Date.now() - days * DAY_MS)
  d.setHours(hour, minute, 0, 0)
  return d.toISOString()
}

export const dayKey = (days: number) =>
  new Date(Date.now() - days * DAY_MS).toISOString().slice(0, 10)

export function wave(seed: number, max: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  const r = x - Math.floor(x)
  return r < 0.55 ? 0 : Math.round(((r - 0.55) / 0.45) * max)
}
