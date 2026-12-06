import { RoleEnforcementConfiguration } from '@living-architecture/riviere-role-enforcement-domain-model'
import { bffApp } from './configurations/bff-app'
import { cliApp } from './configurations/cli-app'
import { domainModel } from './configurations/domain-model'
import { publishedLanguage } from './configurations/published-language'
import { useCases } from './configurations/use-cases'
import { webApp } from './configurations/web-app'
import { allRoles } from './roles'

/**
 * Executable enforcement of:
 * tools/software-factory-v1/docs/architecture/ADR-001-folder-structure-and-roles.md
 */
export const config = RoleEnforcementConfiguration.parse({
  configurations: {
    'apps/bff': bffApp,
    'apps/cli': cliApp,
    'apps/web': webApp,
    'packages/{subdomain}/domain-model': domainModel,
    'packages/{subdomain}/published-language': publishedLanguage,
    'packages/{subdomain}/use-cases': useCases,
  },
  ignorePatterns: [
    '**/__fixtures__/**',
    '**/*.spec.ts',
    '**/*.spec.tsx',
    '**/*.test.ts',
    '**/*.test.tsx',
  ],
  roleDefinitionsDir: '.riviere/role-definitions',
  roles: allRoles,
  unassignedPackages: [],
})
