import { Linter } from 'eslint'
import { parser } from 'typescript-eslint'
import plugin from '@living-architecture/riviere-role-enforcement-domain-model/plugin'
import { location, locationConfiguration, role, RoleEnforcementConfiguration } from '../../index'

const commandInputFactory = role('command-input-factory', {
  forbiddenImportedFunctionCalls: true,
  targets: ['function'],
})

const cliInputParser = role('entrypoint-cli-input-parser', {
  allowedDependencyRoles: [],
  allowedInputs: ['entrypoint-cli-input-parser-input'],
  allowsUnclassifiedInputs: true,
  forbiddenImportedFunctionCalls: true,
  nameMatches: '^parse',
  targets: ['function'],
})

const publishedLanguageEnumeration = role('published-language-enumeration', {
  nameMatches: '^[A-Z][A-Z0-9_]*$',
  targets: ['variable'],
})

const cliInputParserInput = role('entrypoint-cli-input-parser-input', {
  targets: ['interface'],
})

const cliInputParserDependencies = role('entrypoint-cli-input-parser-dependencies', {
  forbiddenInlineCallableMembers: true,
  nameMatches: '.*CliInputParserDependencies$',
  targets: ['interface'],
})

const cliEntrypoint = role('cli-entrypoint', {
  allowedInputs: ['cli-entrypoint-dependencies'],
  forbiddenDependencies: ['cli-entrypoint'],
  forbiddenImportedFunctionCalls: true,
  targets: ['function'],
})

const cliEntrypointDependencies = role('cli-entrypoint-dependencies', {
  forbiddenInlineFunctionImplementations: true,
  nameMatches: '.*EntrypointDependencies$',
  requiresRoleDependencies: true,
  targets: ['interface'],
})

const aggregate = role('aggregate', { targets: ['class'] })

const aggregateRepository = role('aggregate-repository', {
  allowedOutputs: ['aggregate'],
  outputMethodNameMatches: '^load(?:By[A-Z][A-Za-z0-9]*)?$',
  targets: ['class'],
})

const valueObject = role('value-object', {
  forbiddenIndexedAccessType: true,
  allowedStaticMethodNames: ['singleton'],
  forbidNonFactoryStaticMethods: true,
  requiredStaticFactoryMethodNamePrefixes: ['parse', 'from'],
  targets: ['class'],
})

const domainPort = role('domain-port', {
  requiresImplementerRole: 'domain-port-adapter',
  targets: ['interface', 'type-alias'],
})

const domainPortAdapter = role('domain-port-adapter', {
  targets: ['function', 'class'],
})

const config = RoleEnforcementConfiguration.parse({
  configurations: {
    'packages/example': {
      locations: locationConfiguration(
        location('/entrypoint', [
          'command-input-factory',
          'entrypoint-cli-input-parser',
          'entrypoint-cli-input-parser-input',
          'entrypoint-cli-input-parser-dependencies',
          'cli-entrypoint',
          'cli-entrypoint-dependencies',
          'aggregate',
          'aggregate-repository',
          'value-object',
          'domain-port',
          'domain-port-adapter',
          'published-language-enumeration',
        ]),
      ),
    },
  },
  ignorePatterns: [],
  roleDefinitionsDir: '.riviere/role-definitions',
  roles: [
    commandInputFactory,
    cliInputParser,
    cliInputParserInput,
    cliInputParserDependencies,
    cliEntrypoint,
    cliEntrypointDependencies,
    aggregate,
    aggregateRepository,
    valueObject,
    domainPort,
    domainPortAdapter,
    publishedLanguageEnumeration,
  ],
})

export function enforce(
  source: string,
  options: { configDir?: string; filename?: string; roles?: typeof config.roles } = {},
): ReturnType<Linter['verify']> {
  return enforceWithRule(plugin.rules['enforce-roles'], source, options)
}

export function enforceWithoutPluginRule(): ReturnType<Linter['verify']> {
  return enforceWithRule(undefined, '', {})
}

export { config as pluginFixtureConfig }
export { role as createPluginFixtureRole } from '../../index'

function enforceWithRule(
  enforceRolesRule: Parameters<Linter['defineRule']>[1] | undefined,
  source: string,
  options: { configDir?: string; filename?: string; roles?: typeof config.roles },
): ReturnType<Linter['verify']> {
  const configDir = options.configDir ?? '/workspace'
  const linter = new Linter({ configType: 'eslintrc' })
  if (enforceRolesRule === undefined) {
    return []
  }
  linter.defineRule('enforce-roles', enforceRolesRule)
  linter.defineParser('typescript', parser)

  return linter.verify(
    source,
    {
      parser: 'typescript',
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
      },
      rules: {
        'enforce-roles': [
          'error',
          {
            configDir,
            configDisplayPath: '.riviere/roles.ts',
            locationHierarchy: config.locationHierarchy,
            roleDefinitionsDir: config.roleDefinitionsDir,
            roles: options.roles ?? config.roles,
          },
        ],
      },
    },
    { filename: options.filename ?? '/workspace/packages/example/src/entrypoint/input.ts' },
  )
}
