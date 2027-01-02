import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import {
  createPluginFixtureRole,
  enforce,
  pluginFixtureConfig,
} from './__fixtures__/role-enforcement-plugin-fixture'

it('rejects a domain port that no adapter implements', () => {
  const workspaceDir = mkdtempSync(join(tmpdir(), 'role-enforcement-plugin-'))
  const entrypointDir = join(workspaceDir, 'packages/example/src/entrypoint')
  const portPath = join(entrypointDir, 'payment-port.ts')
  const portSource = `/** @riviere-role domain-port */
export interface PaymentAuthorizer {
  authorize(): void
}
`

  try {
    mkdirSync(entrypointDir, { recursive: true })
    writeFileSync(portPath, portSource, { encoding: 'utf8', flag: 'w' })

    const messages = enforce(portSource, { configDir: workspaceDir, filename: portPath })

    expect(messages).toHaveLength(1)
    expect(messages[0]?.message).toContain(
      "Role 'domain-port' must be implemented by at least one 'domain-port-adapter' declaration.",
    )
  } finally {
    rmSync(workspaceDir, { force: true, recursive: true })
  }
})

it('allows a domain port implemented by an adapter in the workspace', () => {
  const workspaceDir = mkdtempSync(join(tmpdir(), 'role-enforcement-plugin-'))
  const entrypointDir = join(workspaceDir, 'packages/example/src/entrypoint')
  const portPath = join(entrypointDir, 'payment-port.ts')
  const adapterPath = join(entrypointDir, 'payment-adapter.ts')
  const portSource = `/** @riviere-role domain-port */
export interface PaymentAuthorizer {
  authorize(): void
}
`

  try {
    mkdirSync(entrypointDir, { recursive: true })
    writeFileSync(portPath, portSource, { encoding: 'utf8', flag: 'w' })
    writeFileSync(
      adapterPath,
      `import type { PaymentAuthorizer } from './payment-port'

/** @riviere-role domain-port-adapter */
export function createPaymentAuthorizer(): PaymentAuthorizer {
  return { authorize() {} }
}
`,
      { encoding: 'utf8', flag: 'w' },
    )

    const messages = enforce(portSource, { configDir: workspaceDir, filename: portPath })

    expect(messages).toStrictEqual([])
  } finally {
    rmSync(workspaceDir, { force: true, recursive: true })
  }
})

it('allows a domain port implemented by an adapter through a barrel re-export', () => {
  const workspaceDir = mkdtempSync(join(tmpdir(), 'role-enforcement-plugin-'))
  const entrypointDir = join(workspaceDir, 'packages/example/src/entrypoint')
  const portPath = join(entrypointDir, 'payment-port.ts')
  const barrelPath = join(entrypointDir, 'index.ts')
  const adapterPath = join(entrypointDir, 'payment-adapter.ts')
  const portSource = `/** @riviere-role domain-port */
export interface PaymentAuthorizer {
  authorize(): void
}
`

  try {
    mkdirSync(entrypointDir, { recursive: true })
    writeFileSync(portPath, portSource, { encoding: 'utf8', flag: 'w' })
    writeFileSync(barrelPath, `export type { PaymentAuthorizer } from './payment-port'\n`, {
      encoding: 'utf8',
      flag: 'w',
    })
    writeFileSync(
      adapterPath,
      `import type { PaymentAuthorizer } from './index'

/** @riviere-role domain-port-adapter */
export function createPaymentAuthorizer(): PaymentAuthorizer {
  return { authorize() {} }
}
`,
      { encoding: 'utf8', flag: 'w' },
    )

    const messages = enforce(portSource, { configDir: workspaceDir, filename: portPath })

    expect(messages).toStrictEqual([])
  } finally {
    rmSync(workspaceDir, { force: true, recursive: true })
  }
})

it('rejects a domain port whose adapter imports it without referencing it', () => {
  const workspaceDir = mkdtempSync(join(tmpdir(), 'role-enforcement-plugin-'))
  const entrypointDir = join(workspaceDir, 'packages/example/src/entrypoint')
  const portPath = join(entrypointDir, 'payment-port.ts')
  const adapterPath = join(entrypointDir, 'payment-adapter.ts')
  const portSource = `/** @riviere-role domain-port */
export interface PaymentAuthorizer {
  authorize(): void
}
`

  try {
    mkdirSync(entrypointDir, { recursive: true })
    writeFileSync(portPath, portSource, { encoding: 'utf8', flag: 'w' })
    writeFileSync(
      adapterPath,
      `import type { PaymentAuthorizer } from './payment-port'

/** @riviere-role domain-port-adapter */
export function createPaymentAuthorizer(): void {
  return undefined
}
`,
      { encoding: 'utf8', flag: 'w' },
    )

    const messages = enforce(portSource, { configDir: workspaceDir, filename: portPath })

    expect(messages).toHaveLength(1)
    expect(messages[0]?.message).toContain(
      "Role 'domain-port' must be implemented by at least one 'domain-port-adapter' declaration.",
    )
  } finally {
    rmSync(workspaceDir, { force: true, recursive: true })
  }
})

it('allows a domain port implemented by an adapter in the same file', () => {
  const workspaceDir = mkdtempSync(join(tmpdir(), 'role-enforcement-plugin-'))
  const entrypointDir = join(workspaceDir, 'packages/example/src/entrypoint')
  const portPath = join(entrypointDir, 'payment-port.ts')
  const portSource = `/** @riviere-role domain-port */
export interface PaymentAuthorizer {
  authorize(): void
}

/** @riviere-role domain-port-adapter */
export function createPaymentAuthorizer(): PaymentAuthorizer {
  return { authorize() {} }
}
`

  try {
    mkdirSync(entrypointDir, { recursive: true })
    writeFileSync(portPath, portSource, { encoding: 'utf8', flag: 'w' })

    const messages = enforce(portSource, { configDir: workspaceDir, filename: portPath })

    expect(messages).toStrictEqual([])
  } finally {
    rmSync(workspaceDir, { force: true, recursive: true })
  }
})

const rolesRequiringDomainConsumer = [
  ...pluginFixtureConfig.roles.filter((item) => item.name !== 'domain-port'),
  createPluginFixtureRole('domain-port', {
    requiresImplementerRole: 'domain-port-adapter',
    requiresDomainConsumer: true,
    targets: ['interface', 'type-alias'],
  }),
]

it('rejects a domain port with an adapter when requiresDomainConsumer is enabled and no domain declaration references it', () => {
  const workspaceDir = mkdtempSync(join(tmpdir(), 'role-enforcement-plugin-'))
  const entrypointDir = join(workspaceDir, 'packages/example/src/entrypoint')
  const portPath = join(entrypointDir, 'payment-port.ts')
  const barrelPath = join(entrypointDir, 'index.ts')
  const adapterPath = join(entrypointDir, 'payment-adapter.ts')
  const portSource = `/** @riviere-role domain-port */
export interface PaymentAuthorizer {
  authorize(): void
}
`

  try {
    mkdirSync(entrypointDir, { recursive: true })
    writeFileSync(portPath, portSource, { encoding: 'utf8', flag: 'w' })
    writeFileSync(barrelPath, `export type { PaymentAuthorizer } from './payment-port'\n`, {
      encoding: 'utf8',
      flag: 'w',
    })
    writeFileSync(
      adapterPath,
      `import type { PaymentAuthorizer } from './index'

/** @riviere-role domain-port-adapter */
export function createPaymentAuthorizer(): PaymentAuthorizer {
  return { authorize() {} }
}
`,
      { encoding: 'utf8', flag: 'w' },
    )

    const messages = enforce(portSource, {
      configDir: workspaceDir,
      filename: portPath,
      roles: rolesRequiringDomainConsumer,
    })

    expect(messages).toHaveLength(1)
    expect(messages[0]?.message).toContain(
      "Role 'domain-port' must be referenced by at least one domain declaration",
    )
  } finally {
    rmSync(workspaceDir, { force: true, recursive: true })
  }
})

it('allows a domain port with an adapter when requiresDomainConsumer is enabled and an aggregate references it', () => {
  const workspaceDir = mkdtempSync(join(tmpdir(), 'role-enforcement-plugin-'))
  const entrypointDir = join(workspaceDir, 'packages/example/src/entrypoint')
  const portPath = join(entrypointDir, 'payment-port.ts')
  const adapterPath = join(entrypointDir, 'payment-adapter.ts')
  const aggregatePath = join(entrypointDir, 'order-aggregate.ts')
  const portSource = `/** @riviere-role domain-port */
export interface PaymentAuthorizer {
  authorize(): void
}
`

  try {
    mkdirSync(entrypointDir, { recursive: true })
    writeFileSync(portPath, portSource, { encoding: 'utf8', flag: 'w' })
    writeFileSync(
      adapterPath,
      `import type { PaymentAuthorizer } from './payment-port'

/** @riviere-role domain-port-adapter */
export function createPaymentAuthorizer(): PaymentAuthorizer {
  return { authorize() {} }
}
`,
      { encoding: 'utf8', flag: 'w' },
    )
    writeFileSync(
      aggregatePath,
      `import type { PaymentAuthorizer } from './payment-port'

/** @riviere-role aggregate */
export class OrderAggregate {
  constructor(private readonly authorizer: PaymentAuthorizer) {}

  place(): void {
    this.authorizer.authorize()
  }
}
`,
      { encoding: 'utf8', flag: 'w' },
    )

    const messages = enforce(portSource, {
      configDir: workspaceDir,
      filename: portPath,
      roles: rolesRequiringDomainConsumer,
    })

    expect(messages).toStrictEqual([])
  } finally {
    rmSync(workspaceDir, { force: true, recursive: true })
  }
})
