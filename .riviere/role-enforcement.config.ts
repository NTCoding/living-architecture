import { RoleEnforcementConfiguration } from '@living-architecture/riviere-role-enforcement-domain-model'
import { app } from './configurations/app'
import { domainModel } from './configurations/domain-model'
import { publishedLanguage } from './configurations/published-language'
import { useCases } from './configurations/use-cases'
import { allRoles } from './roles'

/**
 * Executable enforcement of:
 * docs/architecture/adr/ADR-002-allowed-folder-structures.md
 *
 * ADR-002 and this configuration must remain aligned.
 * Any change to the architecture must update both.
 */

export const config = RoleEnforcementConfiguration.parse({
  configurations: {
    'apps/': app,
    'packages/{subdomain}/domain-model': domainModel,
    'packages/{subdomain}/published-language': publishedLanguage,
    'packages/{subdomain}/use-cases': useCases,
    'tools/': app,
  },
  ignorePatterns: ['**/__fixtures__/**'],
  roleDefinitionsDir: '.riviere/role-definitions',
  roles: allRoles,
  unassignedPackages: [
    'apps/docs',
    'apps/eclair',
    'tools/software-factory-v1/packages/planning/published-language',
    'tools/software-factory-v1/packages/planning/domain-model',
    'tools/software-factory-v1/packages/planning/use-cases',
    'tools/software-factory-v1/packages/issue-tracking/published-language',
    'tools/software-factory-v1/packages/issue-tracking/domain-model',
    'tools/software-factory-v1/packages/issue-tracking/use-cases',
    'tools/software-factory-v1/packages/execution-telemetry/published-language',
    'tools/software-factory-v1/packages/execution-telemetry/domain-model',
    'tools/software-factory-v1/packages/execution-telemetry/use-cases',
    'tools/software-factory-v1/packages/kanban-boards/published-language',
    'tools/software-factory-v1/packages/kanban-boards/domain-model',
    'tools/software-factory-v1/packages/kanban-boards/use-cases',
    'tools/software-factory-v1/packages/inbox/published-language',
    'tools/software-factory-v1/packages/inbox/domain-model',
    'tools/software-factory-v1/packages/inbox/use-cases',
    'tools/software-factory-v1/apps/bff',
    'tools/software-factory-v1/apps/cli',
    'tools/software-factory-v1/apps/web',
  ],
})
