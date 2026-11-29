import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { enforce } from './__fixtures__/role-enforcement-plugin-fixture'

it('reads the role of a list that a barrel re-exports', () => {
  const workspaceDir = mkdtempSync(join(tmpdir(), 'role-enforcement-plugin-'))
  const entrypointDir = join(workspaceDir, 'packages/example/src/entrypoint')
  const listPath = join(entrypointDir, 'payment-methods.ts')
  const barrelPath = join(entrypointDir, 'index.ts')
  const parserPath = join(entrypointDir, 'parse-payment-method.ts')
  const listSource = `/** @riviere-role published-language-enumeration */
export const PAYMENT_METHODS = ['card', 'cash'] as const
`
  const parserSource = `import { PAYMENT_METHODS } from './index'

/** @riviere-role entrypoint-cli-input-parser */
export function parsePaymentMethod(value: string | undefined): string | undefined {
  return PAYMENT_METHODS.find((candidate) => candidate === value)
}
`

  try {
    mkdirSync(entrypointDir, { recursive: true })
    writeFileSync(listPath, listSource, { encoding: 'utf8', flag: 'w' })
    writeFileSync(barrelPath, `export { PAYMENT_METHODS } from './payment-methods'\n`, {
      encoding: 'utf8',
      flag: 'w',
    })
    writeFileSync(parserPath, parserSource, { encoding: 'utf8', flag: 'w' })

    const messages = enforce(parserSource, { configDir: workspaceDir, filename: parserPath })

    expect(messages).toHaveLength(1)
    expect(messages[0]?.message).toContain(
      "Dependency 'published-language-enumeration' is not allowed for role(s) entrypoint-cli-input-parser",
    )
  } finally {
    rmSync(workspaceDir, { force: true, recursive: true })
  }
})
