import { chromium, type Page } from 'playwright'
import {
  FactoryE2eError,
  startFactoryServer,
  type FactorySandboxOptions,
  type FactoryServer,
} from './factory-server'

export interface FactoryPage {
  readonly factory: FactoryServer
  readonly page: Page
  readonly pageErrors: readonly string[]
  readonly open: (path: string) => Promise<void>
  readonly waitForText: (needle: string) => Promise<string>
  readonly close: () => Promise<void>
}

export async function openFactoryPage(
  sandboxName: string,
  port: number,
  options: FactorySandboxOptions = {},
): Promise<FactoryPage> {
  const factory = await startFactoryServer(sandboxName, port, options)
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(30_000)
  const pageErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') {
      pageErrors.push(message.text())
    }
  })
  page.on('pageerror', (error) => {
    pageErrors.push(error.message)
  })
  return {
    factory,
    page,
    pageErrors,
    open: async (path) => {
      await page.goto(`${factory.url}${path}`, { waitUntil: 'domcontentloaded' })
      await page.locator('nav, aside, header').first().waitFor({ state: 'visible' })
    },
    waitForText: async (needle) => {
      await page.waitForFunction(
        (text: string) => document.body.innerText.toLowerCase().includes(text.toLowerCase()),
        needle,
      )
      const text = await page.textContent('body')
      if (text === null) {
        throw new FactoryE2eError('The factory page has no body text.')
      }
      return text
    },
    close: async () => {
      await browser.close()
      factory.stop()
    },
  }
}
