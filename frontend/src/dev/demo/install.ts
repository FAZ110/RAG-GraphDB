import { API_URL } from '@/services/api'
import * as data from './data'

const FLAG = 'atlas:demo'

export function demoOn(): boolean {
  const param = new URLSearchParams(location.search).get('demo')
  if (param !== null) {
    if (param === '0') sessionStorage.removeItem(FLAG)
    else sessionStorage.setItem(FLAG, '1')
  }
  return sessionStorage.getItem(FLAG) === '1'
}

export function setDemo(on: boolean) {
  if (on) sessionStorage.setItem(FLAG, '1')
  else sessionStorage.removeItem(FLAG)
  const url = new URL(location.href)
  url.searchParams.delete('demo')
  location.assign(url)
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function answer(method: string, path: string): Response | null {
  if (method === 'GET' && path === '/spaces') return json(data.spaces)
  if (method === 'GET' && path === '/home') return json(data.home)
  if (method === 'GET' && path === '/analyses') return json(data.analyses)
  if (method === 'GET' && path === '/batches/running') return json(data.runningBatches)
  const [, spaceId, rest] = path.match(/^\/spaces\/([^/]+)\/(.+)$/) ?? []
  if (!spaceId) return null
  if (method === 'GET' && rest === 'pulse') return json(data.pulses[spaceId] ?? null, 200)
  if (method === 'GET' && rest === 'graph/duplicates') return json(data.duplicates[spaceId] ?? [])
  if (method === 'POST' && rest === 'articles/retry') return json({ job_id: 'demo' }, 202)
  return null
}

export function installDemo() {
  const real = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const request = new Request(input, init)
    const url = new URL(request.url)
    const base = new URL(API_URL, location.origin).pathname
    const path = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : null
    return (path !== null && answer(request.method, path)) || real(input, init)
  }
}
