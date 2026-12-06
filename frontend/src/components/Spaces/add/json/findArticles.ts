import { hasField, isRecord } from './articleFields'

const isContainer = (value: unknown) => isRecord(value) || Array.isArray(value)

function collect(value: unknown, top: boolean): unknown[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => {
      const found = isContainer(entry) ? collect(entry, false) : []
      return found.length || !top ? found : [entry]
    })
  }
  if (!isRecord(value)) return []
  if (hasField(value, 'content')) return [value]
  const nested = Object.values(value)
    .filter(isContainer)
    .flatMap((child) => collect(child, false))
  if (nested.length) return nested
  return hasField(value, 'title') || hasField(value, 'url') ? [value] : []
}

export function findArticles(parsed: unknown): unknown[] {
  const found = collect(parsed, true)
  return found.length ? found : [parsed]
}
