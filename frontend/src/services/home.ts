import type { FreshEntity, Home, SpacePulse } from '../types/home'
import { API_URL, readError, spaceUrl } from './api'

export const fetchHome = async (): Promise<Home> => {
  const response = await fetch(`${API_URL}/home`)
  if (!response.ok) throw new Error(await readError(response))
  return response.json()
}

export const fetchFreshEntities = async (spaceId: string): Promise<FreshEntity[]> => {
  const response = await fetch(`${spaceUrl(spaceId)}/graph/fresh`)
  if (!response.ok) throw new Error(await readError(response))
  return response.json()
}

export const fetchSpacePulse = async (
  spaceId: string,
  since: string | null
): Promise<SpacePulse> => {
  const query = since ? `?since=${encodeURIComponent(since)}` : ''
  const response = await fetch(`${spaceUrl(spaceId)}/pulse${query}`)
  if (!response.ok) throw new Error(await readError(response))
  return response.json()
}
