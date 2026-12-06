import type { ArticleRequest } from '@/types'
import { isRecord, readField } from './json/articleFields'
import { findArticles } from './json/findArticles'
import { parseLooseJson } from './json/looseJson'

export interface UploadItem {
  key: string
  title: string
  url: string
  content: string
  /** File name, or null for pasted text. */
  from: string | null
  /** Why it can't be sent; it then stays listed but is left out. */
  problem: string | null
}

let counter = 0

function toItems(parsed: unknown, from: string | null): UploadItem[] {
  return findArticles(parsed).map((raw) => {
    const record = isRecord(raw) ? raw : {}
    const content = typeof raw === 'string' ? raw.trim() : readField(record, 'content')
    return {
      key: `u${counter++}`,
      title: readField(record, 'title'),
      url: readField(record, 'url'),
      content,
      from,
      problem: content ? null : 'Brak treści artykułu',
    }
  })
}

export function parseArticlesJson(text: string): UploadItem[] | null {
  const parsed = parseLooseJson(text)
  return parsed === undefined ? null : toItems(parsed, null)
}

export function textItem(title: string, url: string, content: string): UploadItem {
  return toItems({ title, url, content }, null)[0]
}

export async function parseFile(file: File): Promise<UploadItem[]> {
  if (!file.name.toLowerCase().endsWith('.json')) {
    throw new Error(`${file.name}: obsługiwane są tylko pliki .json`)
  }
  const parsed = parseLooseJson(await file.text())
  if (parsed === undefined) throw new Error(`${file.name}: to nie jest poprawny JSON`)
  return toItems(parsed, file.name)
}

export function toRequest(item: UploadItem): ArticleRequest {
  return { title: item.title, url: item.url, content: item.content }
}

/** Articles from several files; a file that can't be read is reported instead of failing all. */
export async function readFiles(files: Iterable<File>) {
  const items: UploadItem[] = []
  const errors: string[] = []
  for (const file of files) {
    try {
      items.push(...(await parseFile(file)))
    } catch (e) {
      errors.push((e as Error).message)
    }
  }
  return { items, errors }
}
