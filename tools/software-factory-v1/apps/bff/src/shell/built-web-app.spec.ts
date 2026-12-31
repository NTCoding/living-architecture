import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { registerBuiltWebApp } from './built-web-app'

describe('registerBuiltWebApp', () => {
  it('explains how to open the page when no page is built', async () => {
    const app = new Hono()
    registerBuiltWebApp(app, mkdtempSync(path.join(tmpdir(), 'sf-no-page-')))

    const response = await app.request('/epics/software-factory-ux')

    expect(response.status).toBe(404)
    expect(await response.text()).toContain('pnpm factory:ui')
  })
})
