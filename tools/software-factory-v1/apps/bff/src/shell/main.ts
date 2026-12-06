#!/usr/bin/env node
import { serve } from '@hono/node-server'
import { createFactoryApp } from './factory-app'
import { parseFactoryServerOptions } from './factory-server-options'

const LOOPBACK_HOST = '127.0.0.1'

/** @riviere-role main */
export function startFactoryServer(argv: readonly string[]): {
  readonly port: number
  readonly close: () => void
} {
  const parsed = parseFactoryServerOptions(argv)
  if (!parsed.ok) {
    process.stderr.write(`${parsed.message}\n`)
    return { port: 0, close: () => undefined }
  }
  const running = createFactoryApp(parsed.options)
  running.watcher.start()
  running.githubCli?.startPullRequestCacheWarming()
  const server = serve({
    fetch: running.app.fetch,
    port: parsed.options.port,
    hostname: LOOPBACK_HOST,
  })
  return {
    port: parsed.options.port,
    close: () => {
      running.githubCli?.stopPullRequestCacheWarming()
      running.watcher.stop()
      server.close()
    },
  }
}

const started = startFactoryServer(process.argv.slice(2))
process.stdout.write(
  `Software Factory BFF listening on http://${LOOPBACK_HOST}:${String(started.port)}/\n`,
)
