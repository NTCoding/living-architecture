import {
  location,
  locationConfiguration,
} from '@living-architecture/riviere-role-enforcement-domain-model'
import type { RoleName } from '../roles'

export const webApp = {
  locations: locationConfiguration<RoleName>(
    location('/design-system', {
      tokens: {
        roles: ['ui-design-system-token'],
        importRules: { allow: {} },
      },
      primitives: {
        roles: ['ui-design-system-primitive'],
        importRules: { allow: { sibling: ['tokens'] } },
      },
      importRules: { allow: {} },
    }),
    location('/features/{feature}', ['ui-page', 'ui-component', 'ui-state-hook'], {
      allowAnySubLocations: true,
      importRules: {
        allow: {
          root: ['design-system', 'runtime'],
          anySubdomain: ['published-language'],
        },
      },
    }),
    location('/runtime', ['ui-client'], {
      allowAnySubLocations: true,
      importRules: {
        allow: {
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
    location('/shell', ['ui-shell'], {
      allowAnySubLocations: true,
      importRules: {
        allow: {
          root: ['design-system', 'features', 'runtime'],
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
