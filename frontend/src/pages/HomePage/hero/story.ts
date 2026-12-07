import { ARTICLE_FORMS, ENTITY_FORMS, pluralForm } from '@/components/Spaces/spaceText'

const DAY_MS = 24 * 60 * 60 * 1000
const time = new Intl.DateTimeFormat('pl-PL', { hour: '2-digit', minute: '2-digit' })
const date = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long' })
const ARRIVED = { one: 'przybyła', few: 'przybyły', many: 'przybyło' }
const EDITED = { one: 'zmieniła się', few: 'zmieniły się', many: 'zmieniło się' }
const EDITED_ANALYSES = { one: 'analiza', few: 'analizy', many: 'analiz' }
const ARRIVED_ARTICLES = { one: 'przybył', few: 'przybyły', many: 'przybyło' }
const FROM_ARTICLES = { one: 'artykułu', few: 'artykułów', many: 'artykułów' }

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

export function visitText(since: Date, now: Date): string {
  const days = Math.round((startOfDay(now) - startOfDay(since)) / DAY_MS)
  if (days === 0) return `dziś, ${time.format(since)}`
  if (days === 1) return `wczoraj, ${time.format(since)}`
  return date.format(since)
}

export function sinceWord(since: Date, now: Date): string {
  const days = Math.round((startOfDay(now) - startOfDay(since)) / DAY_MS)
  if (days === 0) return time.format(since)
  if (days === 1) return 'wczoraj'
  return date.format(since)
}

export const counted = (count: number, forms: Parameters<typeof pluralForm>[1]) =>
  `${count.toLocaleString('pl-PL')} ${pluralForm(count, forms)}`

interface Change {
  since: string | null
  articles: number
  entities: number
  newArticles: number
  newEntities: number
  editedAnalyses: number
}

export interface Phrase {
  text: string
  figure?: boolean
}

const figure = (count: number, forms: Parameters<typeof pluralForm>[1]): Phrase => ({
  text: counted(count, forms),
  figure: true,
})

export function lastVisit(since: string | null, now: Date): string | undefined {
  return since ? `Ostatnia wizyta: ${visitText(new Date(since), now)}` : undefined
}

export interface Headline {
  phrases: Phrase[]
  note?: Phrase[]
}

const said = (...phrases: Phrase[]): Headline => ({ phrases })

function holds(articles: number, entities: number): Phrase[] {
  return [
    figure(articles, ARTICLE_FORMS),
    ...(entities > 0 ? [{ text: ' · ' }, figure(entities, ENTITY_FORMS)] : []),
  ]
}

export function changeHeadline(
  { since, articles, entities, newArticles, newEntities, editedAnalyses }: Change,
  now: Date
): Headline {
  if (articles === 0) return said({ text: 'Przestrzeń czeka na pierwsze artykuły.' })
  if (!since) return { phrases: [{ text: 'Pierwsza wizyta.' }], note: holds(articles, entities) }
  const from = `Od ${sinceWord(new Date(since), now)}`
  if (newEntities > 0) {
    const source: Phrase[] =
      newArticles > 0 ? [{ text: ' z ' }, figure(newArticles, FROM_ARTICLES)] : []
    return said(
      { text: `${from} ${pluralForm(newEntities, ARRIVED)} ` },
      figure(newEntities, ENTITY_FORMS),
      ...source,
      { text: '.' }
    )
  }
  if (newArticles > 0) {
    return said(
      { text: `${from} ${pluralForm(newArticles, ARRIVED_ARTICLES)} ` },
      figure(newArticles, ARTICLE_FORMS),
      { text: '.' }
    )
  }
  if (editedAnalyses > 0) {
    return said(
      { text: `${from} ${pluralForm(editedAnalyses, EDITED)} ` },
      figure(editedAnalyses, EDITED_ANALYSES),
      { text: '.' }
    )
  }
  return {
    phrases: [{ text: `Bez zmian od ${sinceWord(new Date(since), now)}.` }],
    note: holds(articles, entities),
  }
}
