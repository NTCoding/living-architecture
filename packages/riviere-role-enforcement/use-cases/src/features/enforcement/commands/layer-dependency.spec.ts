import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import path from 'node:path'
import { it } from 'vitest'
import * as enforcementBuilder from '@living-architecture/riviere-role-enforcement-domain-model'
import * as fixtureWorkspace from './__fixtures__/test-fixture-workspace'

const layerTestRoles = [
  enforcementBuilder.role('role-infra', { targets: ['function', 'interface', 'type-alias'] }),
  enforcementBuilder.role('domain-port', { targets: ['interface', 'type-alias'] }),
  enforcementBuilder.role('domain-port-adapter', {
    targets: ['function'],
    forbiddenDependencies: ['domain-port-adapter'],
  }),
  enforcementBuilder.role('command-use-case', {
    targets: ['function'],
    forbiddenDependencies: ['domain-port-adapter', 'domain-port'],
  }),
  enforcementBuilder.role('external-client-service', { targets: ['function'] }),
] as const

const layerTestLocations = enforcementBuilder.locationConfiguration(
  enforcementBuilder.location<(typeof layerTestRoles)[number]['name']>('/domain', ['domain-port']),
  enforcementBuilder.location<(typeof layerTestRoles)[number]['name']>('/infra', ['role-infra'], {
    importRules: { allow: {} },
  }),
)

const layerTestConfig = enforcementBuilder.RoleEnforcementConfiguration.parse({
  configurations: {
    'packages/pkg-a': {
      locations: layerTestLocations,
    },
  },
  ignorePatterns: [],
  roleDefinitionsDir: '.riviere/role-definitions',
  roles: layerTestRoles,
})

const layerTestBootstrap = {
  prefix: 'role-enforcement-layer-',
  roles: layerTestRoles,
  files: {
    'packages/pkg-a/src/infra/source.ts': `/** @riviere-role role-infra */
export function source(): string {
  return 'source'
}
`,
  },
}

const adapterLayerTestBootstrap = {
  ...layerTestBootstrap,
  files: {},
}

it('accepts imports within the infra layer', () => {
  fixtureWorkspace.withWorkspaceFixture(layerTestBootstrap, (workspaceDir) => {
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-a/src/infra/consumer.ts',
      `import { source } from './source'

/** @riviere-role role-infra */
export function consume(): string {
  return source()
}
`,
    )

    const result = runLayerEnforcement(workspaceDir)

    assert.equal(result.exitCode, 0)
    assert.equal(result.stderr, '')
  })
})

it('accepts external library imports from infra', () => {
  fixtureWorkspace.withWorkspaceFixture(layerTestBootstrap, (workspaceDir) => {
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-a/src/infra/consumer.ts',
      `import path from 'node:path'

/** @riviere-role role-infra */
export function consume(): string {
  return path.basename('/tmp/example.txt')
}
`,
    )

    const result = runLayerEnforcement(workspaceDir)

    assert.equal(result.exitCode, 0)
    assert.equal(result.stderr, '')
  })
})

it('rejects imports between domain-port adapters', () => {
  fixtureWorkspace.withWorkspaceFixture(adapterLayerTestBootstrap, (workspaceDir) => {
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-a/src/adapters/github/github-adapter.ts',
      `/** @riviere-role domain-port-adapter */
export function createGithubAdapter(): string {
  return 'github'
}
`,
    )
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-a/src/adapters/oxlint/oxlint-adapter.ts',
      `import { createGithubAdapter } from '../github/github-adapter'

/** @riviere-role domain-port-adapter */
export function createOxlintAdapter(): string {
  return createGithubAdapter()
}
`,
    )

    const result = fixtureWorkspace.runTestRoleEnforcement(createAdapterLayerConfig(), workspaceDir)

    assert.equal(result.exitCode, 1)
    assert.match(
      result.stdout,
      /Forbidden dependency: this file \(domain-port-adapter\) cannot import from a file exporting 'domain-port-adapter'/,
    )
  })
})

it('rejects commands importing concrete domain-port adapters', () => {
  fixtureWorkspace.withWorkspaceFixture(adapterLayerTestBootstrap, (workspaceDir) => {
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-a/src/adapters/oxlint/oxlint-adapter.ts',
      `/** @riviere-role domain-port-adapter */
export function createOxlintAdapter(): string {
  return 'oxlint'
}
`,
    )
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-a/src/commands/run.ts',
      `import { createOxlintAdapter } from '../adapters/oxlint/oxlint-adapter'

/** @riviere-role command-use-case */
export function run(): string {
  return createOxlintAdapter()
}
`,
    )

    const result = fixtureWorkspace.runTestRoleEnforcement(createAdapterLayerConfig(), workspaceDir)

    assert.equal(result.exitCode, 1)
    assert.match(
      result.stdout,
      /Forbidden dependency: this file \(command-use-case\) cannot import from a file exporting 'domain-port-adapter'/,
    )
  })
})

it('rejects imports from infra to another internal layer', () => {
  fixtureWorkspace.withWorkspaceFixture(layerTestBootstrap, (workspaceDir) => {
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-a/src/domain/domain-port.ts',
      `/** @riviere-role domain-port */
export interface DomainPort {
  value(): string
}
`,
    )
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-a/src/infra/consumer.ts',
      `import type { DomainPort } from '../domain/domain-port'

/** @riviere-role role-infra */
export function consume(port: DomainPort): string {
  return port.value()
}
`,
    )

    const result = runLayerEnforcement(workspaceDir)

    assert.equal(result.exitCode, 1)
    assert.equal(result.stderr, '')
    assert.match(result.stdout, /Location '\/infra' cannot import location '\/domain'/)
  })
})

it('rejects workspace package imports from infra when the target is not infra', () => {
  fixtureWorkspace.withWorkspaceFixture(layerTestBootstrap, (workspaceDir) => {
    const packageManifest = {
      name: '@generic/pkg-domain',
      exports: {
        '.': { '@living-architecture/source': './src/index.ts' },
        './package.json': './package.json',
      },
    }
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-domain/package.json',
      JSON.stringify(packageManifest),
    )
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-domain/src/index.ts',
      `export type { DomainPort } from './domain/domain-port'
`,
    )
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-domain/src/domain/domain-port.ts',
      `/** @riviere-role domain-port */
export interface DomainPort {
  value(): string
}
`,
    )
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-a/src/infra/consumer.ts',
      `import type { DomainPort } from '@generic/pkg-domain'

/** @riviere-role role-infra */
export function consume(port: DomainPort): string {
  return port.value()
}
`,
    )
    const packageScopeDir = path.join(workspaceDir, 'node_modules/@generic')
    fs.mkdirSync(packageScopeDir, { recursive: true })
    fs.symlinkSync(
      path.join(workspaceDir, 'packages/pkg-domain'),
      path.join(packageScopeDir, 'pkg-domain'),
      'dir',
    )

    const result = fixtureWorkspace.runTestRoleEnforcement(
      createCrossPackageLayerConfig(),
      workspaceDir,
    )

    assert.equal(result.exitCode, 1)
    assert.equal(result.stderr, '')
    assert.match(result.stdout, /Location '\/infra' cannot import location '\/domain'/)
  })
})

it('rejects workspace package imports when command-use-case forbids domain-port', () => {
  fixtureWorkspace.withWorkspaceFixture(layerTestBootstrap, (workspaceDir) => {
    const packageManifest = {
      name: '@generic/pkg-domain',
      exports: {
        '.': { '@living-architecture/source': './src/index.ts' },
        './package.json': './package.json',
      },
    }
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-domain/package.json',
      JSON.stringify(packageManifest),
    )
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-domain/src/index.ts',
      `export type { DomainPort } from './domain/domain-port'
`,
    )
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-domain/src/domain/domain-port.ts',
      `/** @riviere-role domain-port */
export interface DomainPort {
  value(): string
}
`,
    )
    fixtureWorkspace.writeFixtureFile(
      workspaceDir,
      'packages/pkg-a/src/commands/run.ts',
      `import type { DomainPort } from '@generic/pkg-domain'

/** @riviere-role command-use-case */
export function run(port: DomainPort): string {
  return port.value()
}
`,
    )
    const packageScopeDir = path.join(workspaceDir, 'node_modules/@generic')
    fs.mkdirSync(packageScopeDir, { recursive: true })
    fs.symlinkSync(
      path.join(workspaceDir, 'packages/pkg-domain'),
      path.join(packageScopeDir, 'pkg-domain'),
      'dir',
    )

    const result = fixtureWorkspace.runTestRoleEnforcement(
      createCrossPackageCommandConfig(),
      workspaceDir,
    )

    assert.equal(result.exitCode, 1)
    assert.equal(result.stderr, '')
    assert.match(
      result.stdout,
      /Forbidden dependency: this file \(command-use-case\) cannot import from a file exporting 'domain-port'/,
    )
  })
})

function runLayerEnforcement(workspaceDir: string) {
  return fixtureWorkspace.runTestRoleEnforcement(layerTestConfig, workspaceDir)
}

function createAdapterLayerConfig() {
  const locations = enforcementBuilder.locationConfiguration(
    enforcementBuilder.location<(typeof layerTestRoles)[number]['name']>(
      '/adapters/{adapter}',
      ['domain-port-adapter'],
      {
        allowAnySubLocations: true,
        importRules: {
          allow: {
            root: [{ domain: ['domain-port'] }, { infra: ['external-client-service'] }],
          },
        },
      },
    ),
    enforcementBuilder.location<(typeof layerTestRoles)[number]['name']>('/commands', [
      'command-use-case',
    ]),
    enforcementBuilder.location<(typeof layerTestRoles)[number]['name']>(
      '/domain',
      ['domain-port'],
      { allowAnySubLocations: true },
    ),
    enforcementBuilder.location<(typeof layerTestRoles)[number]['name']>('/infra', [
      'external-client-service',
    ]),
  )
  return enforcementBuilder.RoleEnforcementConfiguration.parse({
    configurations: {
      'packages/pkg-a': {
        locations,
      },
    },
    ignorePatterns: [],
    roleDefinitionsDir: '.riviere/role-definitions',
    roles: layerTestRoles,
  })
}

function createCrossPackageLayerConfig() {
  return enforcementBuilder.RoleEnforcementConfiguration.parse({
    configurations: {
      'packages/pkg-a': {
        locations: layerTestLocations,
      },
      'packages/pkg-domain': {
        locations: enforcementBuilder.locationConfiguration(
          enforcementBuilder.location<(typeof layerTestRoles)[number]['name']>(
            '/domain',
            ['domain-port'],
            { allowAnySubLocations: true },
          ),
        ),
      },
    },
    ignorePatterns: [],
    roleDefinitionsDir: '.riviere/role-definitions',
    roles: layerTestRoles,
  })
}

function createCrossPackageCommandConfig() {
  return enforcementBuilder.RoleEnforcementConfiguration.parse({
    configurations: {
      'packages/pkg-a': {
        locations: enforcementBuilder.locationConfiguration(
          enforcementBuilder.location<(typeof layerTestRoles)[number]['name']>(
            '/commands',
            ['command-use-case'],
            {
              importRules: {
                allow: {
                  anySubdomain: ['domain'],
                },
              },
            },
          ),
        ),
      },
      'packages/pkg-domain': {
        locations: enforcementBuilder.locationConfiguration(
          enforcementBuilder.location<(typeof layerTestRoles)[number]['name']>(
            '/domain',
            ['domain-port'],
            { allowAnySubLocations: true },
          ),
        ),
      },
    },
    ignorePatterns: [],
    roleDefinitionsDir: '.riviere/role-definitions',
    roles: layerTestRoles,
  })
}
