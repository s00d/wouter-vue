// Screenshots of wouter-vue in Vue DevTools for the docs: runs the playground
// dev server with vite-plugin-vue-devtools and drives the real DevTools panel.
//   pnpm --filter playground devtools-shots
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const out = fileURLToPath(new URL('../../docs/src/assets/devtools/', import.meta.url))
const logs = fileURLToPath(new URL('../../node_modules/.cache/logs/', import.meta.url))
const INSPECTOR = '/custom-inspector-tab-view/wouter-vue:routes:0'

const server = await createServer({ root, server: { port: 0 }, logLevel: 'warn' })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch()

/** Opens `url` with the DevTools panel showing `route`; returns the panel and its frame. */
const open = async (url, route) => {
  const context = await browser.newContext({
    viewport: { width: 1500, height: 1000 },
    deviceScaleFactor: 2,
    colorScheme: 'dark',
  })
  // the overlay keeps its state here, not merged with its defaults: all
  // fields, open at once, default size (80% × 60% of the window)
  await context.addInitScript(() => {
    localStorage.setItem(
      '__vue-devtools-frame-state__',
      JSON.stringify({
        width: 80,
        height: 60,
        top: 0,
        left: 50,
        position: 'bottom',
        route: '/',
        open: true,
        isFirstVisit: false,
        minimizePanelInactive: -1,
      })
    )
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => console.error('page error:', e))
  await page.goto(base + url)
  // the floating DevTools button would sit over the bottom of the panel
  await page.addStyleTag({ content: '.vue-devtools__panel { display: none !important }' })
  const panel = page.locator('#vue-devtools-iframe')
  await panel.waitFor()
  const frame = page.frameLocator('#vue-devtools-iframe')
  current = page
  // the panel opens on its last page: go to the one wanted from its sidebar
  await frame.locator(`a[href="${route}"]`).click()
  return { page, panel, frame, close: () => context.close() }
}
let current
const shot = async (panel, name) => {
  await panel.screenshot({ path: `${out}${name}.png` })
  console.log(`docs/src/assets/devtools/${name}.png`)
}

try {
  // 1. Routes inspector: the table and the current location
  {
    const { panel, frame, close } = await open('/settings/keys/api', INSPECTOR)
    await frame.getByText('Current location: /settings/keys/api').click()
    await frame.getByText('active links').waitFor()
    await shot(panel, 'inspector')
    // 2. search by URL: what /users/7 matches, and that record
    await frame.getByPlaceholder('Search routes or a URL').fill('/users/7')
    await frame.getByText('matches').first().waitFor()
    await frame.getByText('/users/:id(\\d+)', { exact: true }).click()
    await frame.getByText('full path').waitFor()
    await shot(panel, 'inspector-search')
    await close()
  }
  // 3. timeline: each navigation with its kind
  {
    const { page, panel, frame, close } = await open('/', INSPECTOR)
    await frame.getByText('Timeline', { exact: true }).click()
    await frame.locator('.recording-btn').dispatchEvent('click')
    for (const name of ['Users', 'User 2', 'Settings', 'Keys', 'Lazy', 'Old link', 'Broken link']) {
      await page.getByRole('link', { name, exact: true }).click()
      await frame
        .getByText(/catch-all|push|redirect/)
        .last()
        .waitFor()
    }
    await page.goBack()
    await frame.getByText('history').waitFor()
    await frame.getByText('redirect', { exact: true }).click()
    await frame.getByText('Event Info').waitFor()
    await shot(panel, 'timeline')
    await close()
  }
  // 4. component tree: routing tags and the Routing state of a <View>
  {
    const { panel, frame, close } = await open('/settings/keys/api', '/components')
    await frame.getByText('View', { exact: true }).first().click()
    await frame.getByText('Routing').waitFor()
    await shot(panel, 'components')
    await close()
  }
} catch (error) {
  // what the panel showed when a step failed
  if (current) {
    await current.screenshot({ path: `${logs}devtools-shots-failed.png` })
    const iframe = current.frames().find((f) => f.url().includes('__devtools__'))
    console.error(`panel: ${iframe?.url()}\n${await iframe?.locator('body').innerText()}`)
    console.error(`screenshot: node_modules/.cache/logs/devtools-shots-failed.png`)
  }
  throw error
} finally {
  await browser.close()
  await server.close()
}
