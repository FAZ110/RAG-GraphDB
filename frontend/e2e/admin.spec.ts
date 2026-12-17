import { expect, test } from '@playwright/test'
import type { APIRequestContext, Page } from '@playwright/test'

// jan@atlas.test is the account no other E2E test signs in with, so blocking it disturbs nothing.
const TARGET = 'jan@atlas.test'

const origin = (page: Page) => ({ Origin: new URL(page.url()).origin })

const devLogin = (request: APIRequestContext, email: string) =>
  request.post('/api/auth/dev-login', { data: { email } })

let restore: (() => Promise<void>) | undefined

// Whatever fails, the account is unblocked and registration set back, so later runs start clean.
test.afterEach(async () => {
  await restore?.()
  restore = undefined
})

test('admin blocks and unblocks an account and switches registration', async ({
  page,
  request,
}) => {
  await page.goto('/login')
  await page.getByRole('button', { name: /admin@atlas\.test/ }).click()
  await expect(page.getByRole('button', { name: 'Wyloguj' })).toBeVisible()

  const users = await (await page.request.get('/api/admin/users')).json()
  const target = users.find((u: { email: string }) => u.email === TARGET)
  const config = await (await page.request.get('/api/auth/config')).json()
  restore = async () => {
    await page.request.patch(`/api/admin/users/${target.id}`, {
      data: { disabled: false },
      headers: origin(page),
    })
    await page.request.put('/api/admin/settings', {
      data: { registration_open: config.registration_open },
      headers: origin(page),
    })
  }

  await page.goto('/admin')
  const row = page.getByRole('listitem').filter({ hasText: TARGET })

  await row.getByRole('button', { name: 'Zablokuj konto' }).click()
  await page.getByRole('button', { name: 'Zablokuj', exact: true }).click()
  await expect(row.getByText('Zablokowane')).toBeVisible()
  expect((await devLogin(request, TARGET)).status()).toBe(403)

  await row.getByRole('button', { name: 'Odblokuj konto' }).click()
  await expect(row.getByText('Zablokowane')).toBeHidden()
  expect((await devLogin(request, TARGET)).status()).toBe(200)

  const registration = page.getByRole('switch', { name: 'Pozwól zakładać nowe konta' })
  const wasOpen = config.registration_open
  await registration.click()
  await expect(registration).toHaveAttribute('aria-checked', String(!wasOpen))
  const saved = await (await request.get('/api/auth/config')).json()
  expect(saved.registration_open).toBe(!wasOpen)
})
