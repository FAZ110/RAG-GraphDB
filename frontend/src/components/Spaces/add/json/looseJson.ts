const SMART_QUOTES = new Set(['“', '”', '„'])

const unfence = (text: string) =>
  text
    .trim()
    .replace(/^```[\w-]*[ \t]*\r?\n?/, '')
    .replace(/\r?\n?```$/, '')
    .trim()

function clean(text: string): string {
  let out = ''
  let quote: 'plain' | 'smart' | null = null
  let lastComma = -1
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quote) {
      if (ch === '\\') {
        out += ch + (text[++i] ?? '')
      } else if (ch === '"' || (quote === 'smart' && SMART_QUOTES.has(ch))) {
        out += '"'
        quote = null
      } else {
        out += ch
      }
      continue
    }
    if (ch === '/' && text[i + 1] === '/') {
      while (i + 1 < text.length && text[i + 1] !== '\n') i++
      continue
    }
    if (ch === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2)
      i = end < 0 ? text.length : end + 1
      continue
    }
    if ((ch === ']' || ch === '}') && lastComma >= 0) {
      out = out.slice(0, lastComma) + out.slice(lastComma + 1)
    }
    if (/\s/.test(ch)) {
      out += ch
      continue
    }
    lastComma = ch === ',' ? out.length : -1
    if (ch === '"' || SMART_QUOTES.has(ch)) {
      quote = ch === '"' ? 'plain' : 'smart'
      out += '"'
    } else {
      out += ch
    }
  }
  return out
}

const tryParse = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

export function parseLooseJson(text: string): unknown {
  const body = unfence(text)
  if (!body.startsWith('[') && !body.startsWith('{')) return undefined
  const strict = tryParse(body)
  if (strict !== undefined) return strict
  const cleaned = clean(body)
  return (
    tryParse(cleaned) ??
    (cleaned.startsWith('{')
      ? tryParse(`[${cleaned.replace(/}[ \t\r]*\n\s*{/g, '},{')}]`)
      : undefined)
  )
}
