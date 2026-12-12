import { expect, type Page, test } from '@playwright/test'

const h1 = (page: Page) => page.getByRole('heading', { level: 1 })
const nav = (page: Page, name: string) =>
  page.getByRole('navigation').first().getByRole('link', { name, exact: true })

test('links navigate without a page load and mark the active one', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => ((window as { marker?: number }).marker = 1))
  await nav(page, 'Users').click()
  await expect(h1(page)).toHaveText('Users')
  await expect(page).toHaveURL('/users')
  await expect(nav(page, 'Users')).toHaveAttribute('aria-current', 'page')
  await expect(nav(page, 'Home')).not.toHaveAttribute('aria-current')
  // same document: the marker survived
  expect(await page.evaluate(() => (window as { marker?: number }).marker)).toBe(1)
})

test('params: a param change reuses the page, prefix link stays active', async ({ page }) => {
  await page.goto('/users')
  await page.getByRole('link', { name: 'User 2' }).click()
  await expect(h1(page)).toHaveText('User 2')
  await expect(nav(page, 'Users')).toHaveAttribute('aria-current', 'true')
  await page.getByRole('link', { name: 'Next user' }).click()
  await expect(h1(page)).toHaveText('User 3')
  await expect(page.getByTestId('user-mounts')).toHaveText('1')
})

test('param regex rejects a non-number: catch-all page', async ({ page }) => {
  await page.goto('/users/abc')
  await expect(h1(page)).toHaveText('404')
  await expect(page.getByText('Nothing at /users/abc')).toBeVisible()
})

test('nested routes keep the layout mounted', async ({ page }) => {
  await page.goto('/settings')
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible()
  await page.getByRole('link', { name: 'Keys', exact: true }).click()
  await expect(page.getByTestId('key')).toHaveText('No key selected')
  await page.getByRole('link', { name: 'Key 7' }).click()
  await expect(page.getByTestId('key')).toHaveText('Key 7')
  await expect(page.getByRole('link', { name: 'Keys', exact: true })).toHaveAttribute(
    'aria-current',
    'true'
  )
  await expect(page.getByTestId('layout-mounts')).toHaveText('1')
  await expect(page.getByTestId('title')).toHaveText('Keys')
})

test('back and forward follow history', async ({ page }) => {
  await page.goto('/')
  await nav(page, 'Users').click()
  await nav(page, 'Search').click()
  await expect(h1(page)).toHaveText('Search')
  await page.goBack()
  await expect(h1(page)).toHaveText('Users')
  await page.goForward()
  await expect(h1(page)).toHaveText('Search')
})

test('query string: typing replaces the history entry', async ({ page }) => {
  await page.goto('/')
  await nav(page, 'Search').click()
  await page.getByLabel('query').pressSequentially('vue')
  await expect(page).toHaveURL('/search?q=vue')
  await expect(page.getByTestId('query')).toHaveText('Results for “vue”')
  await page.goBack()
  await expect(h1(page)).toHaveText('Home')
})

test('deep link with a query renders it', async ({ page }) => {
  await page.goto('/search?q=router')
  await expect(page.getByLabel('query')).toHaveValue('router')
})

test('lazy page loads its chunk on first visit', async ({ page }) => {
  await page.goto('/')
  const chunk = page.waitForRequest((r) => /Lazy-.*\.js$/.test(r.url()))
  await nav(page, 'Lazy').click()
  await chunk
  await expect(h1(page)).toHaveText('Lazy page')
})

test('redirect replaces the history entry', async ({ page }) => {
  await page.goto('/')
  await nav(page, 'Old link').click()
  await expect(page).toHaveURL('/users')
  await page.goBack()
  await expect(h1(page)).toHaveText('Home')
})

test('modified click opens a new tab and leaves this page', async ({ page, context }) => {
  await page.goto('/')
  const opened = context.waitForEvent('page')
  await nav(page, 'Users').click({
    modifiers: [process.platform === 'darwin' ? 'Meta' : 'Control'],
  })
  const tab = await opened
  await tab.waitForLoadState()
  await expect(h1(tab)).toHaveText('Users')
  await expect(h1(page)).toHaveText('Home')
})

test('unknown URL renders the catch-all', async ({ page }) => {
  await page.goto('/')
  await nav(page, 'Broken link').click()
  await expect(h1(page)).toHaveText('404')
})
