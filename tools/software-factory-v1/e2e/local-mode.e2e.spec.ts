import path from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { afterAll, describe, expect, it } from 'vitest'
import { EPIC, SCREENS } from './support/factory-screens'

const LOCAL_URL = 'http://127.0.0.1:4851'
const WEB_ROOT = path.resolve(process.cwd(), 'tools/software-factory-v1/apps/web')

const LOCAL_SCREENS = SCREENS.map((screen) =>
  screen.name === 'run-details' ? { ...screen, path: '/in-progress/run-409' } : screen,
)

const problems: string[] = []
const factoryRequests: string[] = []

process.env['VITE_FACTORY_MODE'] = 'demo'
const webApp = await createServer({
  root: WEB_ROOT,
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 4851, strictPort: true },
})
await webApp.listen()
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

page.on('console', (message) => {
  if (message.type() === 'error') {
    problems.push(message.text())
  }
})
page.on('pageerror', (error) => {
  problems.push(error.message)
})
page.on('request', (request) => {
  const { pathname } = new URL(request.url())
  if (pathname.startsWith('/api/')) {
    factoryRequests.push(pathname)
  }
})

async function open(pathname: string, ready: string): Promise<void> {
  await page.goto(`${LOCAL_URL}${pathname}`, { waitUntil: 'domcontentloaded' })
  await page.getByText(ready, { exact: false }).first().waitFor({ timeout: 30_000 })
}

afterAll(async () => {
  await browser.close()
  await webApp.close()
  delete process.env['VITE_FACTORY_MODE']
})

describe('Factory web app without a server', () => {
  it.each(LOCAL_SCREENS)('shows the $name screen', async (screen) => {
    await open(screen.path, screen.ready)

    expect(await page.textContent('body')).toContain(screen.ready)
  })

  it('keeps an edit in the browser when the page reloads', async () => {
    await open(`/epics/${EPIC}?doc=prd`, 'Planning complete')
    await page.locator('.ProseMirror p').first().click()
    await page.keyboard.type('Delta')
    await page.waitForFunction(() =>
      Object.values({ ...localStorage }).some((stored) => String(stored).includes('Delta')),
    )

    await page.reload()
    await page.locator('.ProseMirror p').first().waitFor()

    expect(await page.locator('.ProseMirror').innerText()).toContain('Delta')
  })

  it('makes no request to the factory server', () => {
    expect(factoryRequests).toStrictEqual([])
  })

  it('reports no console or page errors', () => {
    expect(problems).toStrictEqual([])
  })
})
