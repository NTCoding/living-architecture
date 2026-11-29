import {
  location,
  locationConfiguration,
} from '@living-architecture/riviere-role-enforcement-domain-model'
import type { RoleName } from '../roles'

const entrypointRoles: RoleName[] = [
  'http-entrypoint',
  'http-response-formatter',
  'sse-stream-entrypoint',
  'command-use-case-input',
]
const platformRoles: RoleName[] = ['http-response-formatter', 'sse-stream-entrypoint']
const externalClientRoles: RoleName[] = [
  'external-client-service',
  'external-client-model',
  'external-client-error',
]

export const bffApp = {
  locations: locationConfiguration<RoleName>(
    location('/features/{feature}', {
      entrypoint: {
        '{entrypoint}': entrypointRoles,
        _platform: {
          roles: platformRoles,
          importRules: { importableFrom: 'withinParentLocation' },
        },
      },
      'adapters/{adapter}': {
        roles: ['domain-port-adapter'],
      },
      importRules: {
        allow: {
          root: ['infra'],
          anySubdomain: ['commands', 'queries', 'data-access', 'domain', 'published-language'],
        },
      },
    }),
    location('/infra', {
      http: ['http-response-formatter', ...externalClientRoles],
      'external-clients/{client}': externalClientRoles,
      importRules: {
        allow: {
          anySubdomain: ['published-language'],
        },
      },
    }),
    location('/shell', ['main'], {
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
