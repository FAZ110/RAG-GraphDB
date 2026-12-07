import type { AnalysisListItem } from '@/types/analysis'
import type { ActivityDay, Home, SpacePulse } from '@/types/home'
import type { Batch, Space } from '@/types'
import { at, dayKey, wave } from './days'

const ENERGY = 'demo-energy'
const COFFEE = 'demo-coffee'
const AI = 'demo-ai'

export const spaces: Space[] = [
  {
    id: ENERGY,
    name: 'Transformacja energetyczna',
    created_at: at(60),
    article_count: 24,
    entity_count: 2104,
  },
  { id: COFFEE, name: 'Rynek kawy', created_at: at(90), article_count: 61, entity_count: 1487 },
  { id: AI, name: 'AI Act', created_at: at(120), article_count: 43, entity_count: 625 },
]

function activity(days: number, seed: number, today: Partial<ActivityDay> = {}): ActivityDay[] {
  return Array.from({ length: days }, (_, i) => {
    const ago = days - 1 - i
    const articles = wave(seed + i, 6)
    return {
      day: dayKey(ago),
      articles,
      entities: articles * 11 + wave(seed * 3 + i, 9),
      analyses: wave(seed * 7 + i, 2),
      ...(ago === 0 ? today : {}),
    }
  }).filter((d) => d.articles + d.entities + d.analyses > 0)
}

export const home: Home = {
  since: at(1, 18, 40),
  totals: {
    spaces: 3,
    articles: 128,
    entities: 4216,
    analyses: 7,
    week_articles: 25,
    week_entities: 212,
    week_analyses: 3,
    new_articles: 18,
    new_entities: 212,
  },
  recent_spaces: [
    {
      id: ENERGY,
      name: 'Transformacja energetyczna',
      article_count: 24,
      entity_count: 2104,
      last_used: at(0, 9, 12),
    },
    {
      id: COFFEE,
      name: 'Rynek kawy',
      article_count: 61,
      entity_count: 1487,
      last_used: at(1, 11, 5),
    },
    { id: AI, name: 'AI Act', article_count: 43, entity_count: 625, last_used: at(12) },
  ],
  recent_articles: [],
  failed: [
    {
      space_id: ENERGY,
      space_name: 'Transformacja energetyczna',
      article_ids: ['demo-a1', 'demo-a2'],
    },
  ],
  activity: activity(140, 3, { articles: 18, entities: 188, analyses: 1 }),
}

export const pulses: Record<string, SpacePulse> = {
  [ENERGY]: {
    articles: 24,
    entities: 2104,
    analyses: 3,
    new_articles: 18,
    new_entities: 188,
    edited_analyses: 1,
    activity: activity(14, 5, { articles: 18, entities: 188, analyses: 1 }),
  },
  [COFFEE]: {
    articles: 61,
    entities: 1487,
    analyses: 2,
    new_articles: 0,
    new_entities: 24,
    edited_analyses: 0,
    activity: activity(14, 8, { articles: 0, entities: 0, analyses: 0 }),
  },
  [AI]: {
    articles: 43,
    entities: 625,
    analyses: 2,
    new_articles: 0,
    new_entities: 0,
    edited_analyses: 0,
    activity: [],
  },
}

export const runningBatches: Batch[] = [
  {
    id: 'demo-batch',
    space_id: ENERGY,
    space_name: 'Transformacja energetyczna',
    created_at: at(0, 9, 12),
    total: 24,
    ok: 16,
    pending: 4,
    processing: 2,
    error: 2,
    paused: 0,
    cancelled: 0,
    nodes_count: 188,
  } as Batch,
]

const pair = (i: number) => ({ id: `demo-dup-${i}`, score: 0.9, lexical: 0.8, nodes: [] })
export const duplicates: Record<string, unknown[]> = {
  [ENERGY]: [0, 1, 2, 3, 4].map(pair),
  [COFFEE]: [pair(5)],
  [AI]: [],
}

const analysis = (id: string, space: Space, name: string, days: number): AnalysisListItem => ({
  id,
  space_id: space.id,
  space_name: space.name,
  name,
  created_at: at(days + 5),
  updated_at: at(days, 17),
  entity_count: 12,
  labels: [],
})

export const analyses: AnalysisListItem[] = [
  analysis('demo-an1', spaces[0], 'Sieć dostawców PGE', 1),
  analysis('demo-an2', spaces[1], 'Ceny a pogoda', 3),
  analysis('demo-an3', spaces[2], 'Kto lobbował za AI Act', 14),
  analysis('demo-an4', spaces[0], 'Spółki skarbu państwa', 21),
  analysis('demo-an5', spaces[1], 'Import zielonej kawy', 30),
]
