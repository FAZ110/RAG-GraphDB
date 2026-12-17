import { expect, test } from '@playwright/test'

let spaceId: string | undefined

// In a hook, not `finally`: the hook gets its own time, so a stuck step can't hide behind the cleanup.
test.afterEach(async ({ page }) => {
  if (!spaceId) return
  const res = await page.request.delete(`/api/spaces/${spaceId}`, {
    headers: { Origin: new URL(page.url()).origin },
  })
  expect(res.status()).toBe(204)
  spaceId = undefined
})

// shortcut: the graph is seeded through the API instead of extracted, so no LLM is called;
// extraction itself is covered by backend/tests/integration/test_extract_task.py.
test('graph of a seeded space shows up and an analysis built from it is saved', async ({
  page,
}) => {
  await page.goto('/login')
  await page.getByRole('button', { name: /anna@atlas\.test/ }).click()
  await expect(page.getByRole('button', { name: 'Wyloguj' })).toBeVisible()

  // Same origin as the app, so the session cookie and the CSRF check both pass.
  const headers = { Origin: new URL(page.url()).origin }
  const post = async (path: string, data: object) => {
    const res = await page.request.post(`/api${path}`, { data, headers })
    expect(res.ok(), await res.text()).toBe(true)
    return res.json()
  }

  const space = await post('/spaces', { name: `e2e-${Date.now()}` })
  spaceId = space.id
  const jan = await post(`/spaces/${space.id}/graph/nodes`, {
    name: 'Jan Kowalski',
    label: 'OSOBA',
  })
  const inter = await post(`/spaces/${space.id}/graph/nodes`, { name: 'Inter', label: 'KLUB' })
  await post(`/spaces/${space.id}/graph/edges`, {
    source_id: jan.id,
    target_id: inter.id,
    type: 'GRA_W',
  })

  await page.goto(`/graph/${space.id}`)
  await expect(page.getByText('2 encje · 1 powiązanie')).toBeVisible()

  await page.goto(`/analyses/${space.id}/new`)
  await page.getByPlaceholder('Szukaj encji, artykułu lub typu').fill('Jan')
  await expect(page.getByRole('option', { name: /Jan Kowalski/ })).toBeVisible()
  await page.keyboard.press('Enter')
  // The first entity saves the draft, which then gets its own address.
  await expect(page).toHaveURL(new RegExp(`/analyses/${space.id}/(?!new)[^/]+$`))
  const analysisId = page.url().split('/').pop()

  await page.getByRole('button', { name: 'Rozwiń', exact: true }).click()
  await page.getByRole('button', { name: /^Dodaj/ }).click()
  await expect(page.getByRole('status')).toHaveAccessibleName('Zapisano')

  await expect(async () => {
    const res = await page.request.get(`/api/spaces/${space.id}/analyses/${analysisId}`)
    const saved = await res.json()
    expect(saved.entities.map((e: { name: string }) => e.name).sort()).toEqual([
      'Inter',
      'Jan Kowalski',
    ])
    expect(saved.edges).toHaveLength(1)
  }).toPass()

  // The saved canvas comes back after a reload.
  await page.reload()
  await expect(page.getByText('2 encje')).toBeVisible()
})
