import {
  location,
  locationConfiguration,
} from '@living-architecture/riviere-role-enforcement-domain-model'
import { publishedLanguageRoles, type RoleName } from '../roles'

export const publishedLanguage = {
  locations: locationConfiguration<RoleName>(
    location('/published-language', publishedLanguageRoles, {
      allowAnySubLocations: true,
      importRules: { allow: { anySubdomain: ['published-language'] } },
    }),
  ),
  packageManifest: {
    requiredNonEmptyStringProperties: ['description'],
  },
}
