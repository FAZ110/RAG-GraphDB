const ALIASES = {
  content: [
    'content',
    'text',
    'body',
    'tresc',
    'articlebody',
    'fulltext',
    'articletext',
    'maintext',
    'article',
  ],
  title: ['title', 'headline', 'tytul', 'heading', 'name', 'subject'],
  url: ['url', 'link', 'href', 'sourceurl', 'adres', 'uri', 'permalink', 'source'],
}

export type ArticleField = keyof typeof ALIASES

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const normalize = (key: string) =>
  key
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[\s_-]/g, '')

function valuesOf(record: Record<string, unknown>, field: ArticleField): unknown[] {
  const byName = new Map(Object.entries(record).map(([key, value]) => [normalize(key), value]))
  return ALIASES[field].filter((name) => byName.has(name)).map((name) => byName.get(name))
}

export const hasField = (record: Record<string, unknown>, field: ArticleField) =>
  valuesOf(record, field).length > 0

const asText = (value: unknown, field: ArticleField) => {
  if (typeof value === 'string') return value.trim()
  const paragraphs = field === 'content' && Array.isArray(value) ? value : []
  return paragraphs.every((p) => typeof p === 'string') ? paragraphs.join('\n\n').trim() : ''
}

export function readField(record: Record<string, unknown>, field: ArticleField): string {
  for (const value of valuesOf(record, field)) {
    const text = asText(value, field)
    if (text) return text
  }
  return ''
}
