import {
  location,
  locationConfiguration,
} from '@living-architecture/riviere-role-enforcement-domain-model'
import type { RoleName } from '../roles'

const entrypointRoles: RoleName[] = [
  'cli-entrypoint',
  'cli-entrypoint-dependencies',
  'cli-output-formatter',
  'cli-response-writer',
  'command-input-factory',
  'command-input-factory-dependencies',
  'command-input-factory-input',
  'entrypoint-cli-input-parser',
  'entrypoint-cli-input-parser-dependencies',
  'entrypoint-cli-input-parser-input',
]
const entrypointPlatformCliRoles: RoleName[] = [
  'entrypoint-cli-input-parser',
  'entrypoint-cli-input-parser-dependencies',
  'cli-output-formatter',
]
const cliPresentationRoles: RoleName[] = [
  'cli-error',
  'cli-output',
  'cli-output-formatter',
  'cli-response-formatter',
  'cli-response-writer',
  'cli-error-handler',
]
const shellRoles: RoleName[] = ['main', 'cli-error-handler']
const externalClientRoles: RoleName[] = [
  'external-client-service',
  'external-client-model',
  'external-client-error',
]

export const cliApp = {
  locations: locationConfiguration<RoleName>(
    location('/features/{feature}', {
      entrypoint: {
        '{entrypoint}': entrypointRoles,
        _platform: {
          cli: entrypointPlatformCliRoles,
          importRules: { importableFrom: 'withinParentLocation' },
        },
      },
      importRules: {
        allow: {
          root: ['infra'],
          anySubdomain: ['commands', 'queries', 'external-clients', 'published-language'],
        },
      },
    }),
    location('/infra', {
      'cli/presentation': cliPresentationRoles,
      'external-clients/{client}': {
        roles: externalClientRoles,
        importRules: { allow: {} },
      },
      importRules: {
        allow: {
          anySubdomain: ['published-language'],
        },
      },
    }),
    location('/shell', shellRoles, {
      importRules: {
        allow: {
          root: ['features', 'infra'],
          anySubdomain: [
            'commands',
            'queries',
            'data-access',
            'adapters',
            'external-clients',
            'published-language',
          ],
        },
      },
    }),
  ),
}
