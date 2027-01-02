import { existsSync } from 'node:fs'
import path from 'node:path'
import { serveStatic } from '@hono/node-server/serve-static'
import type { Hono } from 'hono'

const PAGE_IS_NOT_BUILT =
  'The page is not built here. Run `pnpm factory:ui` and open the address that it prints.'

/**
 * @riviere-role main
 * Serves the built page. A factory that compiles the page from its sources has no built page, and its
 * page has an address of its own.
 */
export function registerBuiltWebApp(app: Hono, webDistDirectory: string): void {
  if (!existsSync(path.join(webDistDirectory, 'index.html'))) {
    app.get('*', (context) => context.text(PAGE_IS_NOT_BUILT, 404))
    return
  }
  app.use('*', serveStatic({ root: webDistDirectory }))
  app.get('*', serveStatic({ root: webDistDirectory, path: 'index.html' }))
}
