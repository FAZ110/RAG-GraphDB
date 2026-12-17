import { expect, test } from '@playwright/test'

test('a signed-out visit goes to sign-in and comes back to the page asked for', async ({ page }) => {
  await page.goto('/analyses?space=x')
  await expect(page).toHaveURL(/\/login\?next=%2Fanalyses%3Fspace%3Dx$/)

  await page.getByRole('button', { name: /anna@atlas\.test/ }).click()
  await expect(page).toHaveURL(/\/analyses\?space=x$/)
  await expect(page.getByRole('button', { name: 'Wyloguj' })).toBeVisible()
})

test('a sign-in link pointing outside the app lands on the start page', async ({ page }) => {
  await page.goto('/login?next=//example.com')
  await page.getByRole('button', { name: /anna@atlas\.test/ }).click()
  await expect(page.getByRole('button', { name: 'Wyloguj' })).toBeVisible()
  // A relative URL is resolved against baseURL, so this also checks we stayed on the app's host.
  await expect(page).toHaveURL('/')
})
