import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'

export default function buildWebAppInBffMode(): void {
  const nxCliPath = createRequire(import.meta.url).resolve('nx/bin/nx.js')
  execFileSync(process.execPath, [nxCliPath, 'build', '@software-factory/web'], {
    env: { ...process.env, NODE_ENV: 'production', VITE_FACTORY_MODE: 'bff' },
    stdio: 'ignore',
  })
}
