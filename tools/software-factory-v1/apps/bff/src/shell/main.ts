#!/usr/bin/env node
import { serve } from '@hono/node-server'
import { createFactoryApp } from './factory-app'
import { parseFactoryServerOptions } from './factory-server-options'

const LOOPBACK_HOST = '127.0.0.1'

/** @riviere-role main */
export function startFactoryServer(argv: readonly string[]): void {
  const parsed = parseFactoryServerOptions(argv)
  if (!parsed.ok) {
    process.stderr.write(`${parsed.message}\n`)
    process.exitCode = 1
    return
  }
  const address = `http://${LOOPBACK_HOST}:${String(parsed.options.port)}/`
  const running = createFactoryApp(parsed.options)
  const server = serve(
    { fetch: running.app.fetch, port: parsed.options.port, hostname: LOOPBACK_HOST },
    () => {
      running.watcher.start()
      running.githubCli?.startPullRequestCacheWarming()
      process.stdout.write(`Software Factory BFF listening on ${address}\n`)
    },
  )
  server.on('error', (error: Error) => {
    process.stderr.write(`Software Factory BFF cannot listen on ${address}: ${error.message}\n`)
    process.exitCode = 1
  })
}

startFactoryServer(process.argv.slice(2))
