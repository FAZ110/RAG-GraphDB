import { expect, test } from '@playwright/test'

let spaceId: string | undefined

test.afterEach(async ({ page }) => {
  if (!spaceId) return
  const res = await page.request.delete(`/api/spaces/${spaceId}`, {
    headers: { Origin: new URL(page.url()).origin },
  })
  expect(res.status()).toBe(204)
  spaceId = undefined
})

test('global search finds an entity by meaning and opens it in the graph', async ({ page }) => {
  // A word no other entity has, so the match is this one wherever the test runs.
  const name = `Zygfryd Kwarcowy e2e${Date.now()}`

  await page.goto('/login')
  await page.getByRole('button', { name: /anna@atlas\.test/ }).click()
  await expect(page.getByRole('button', { name: 'Wyloguj' })).toBeVisible()

  const headers = { Origin: new URL(page.url()).origin }
  const post = async (path: string, data: object) => {
    const res = await page.request.post(`/api${path}`, { data, headers })
    expect(res.ok(), await res.text()).toBe(true)
    return res.json()
  }
  const space = await post('/spaces', { name: `e2e-search-${Date.now()}` })
  spaceId = space.id
  const entity = await post(`/spaces/${space.id}/graph/nodes`, { name, label: 'OSOBA' })

  await page.keyboard.press('Control+k')
  await page.getByRole('textbox', { name: 'Szukaj' }).fill(name)
  await page.getByRole('option', { name: new RegExp(name) }).click()

  await expect(page).toHaveURL(new RegExp(`/graph/${space.id}\\?focus=${entity.id}$`))
})
