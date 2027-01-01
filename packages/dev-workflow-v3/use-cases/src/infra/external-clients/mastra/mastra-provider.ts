import { GatewayRegistry } from '@mastra/core/llm'

/** @riviere-role external-client-model */
export interface MastraProvider {
  readonly id: string
  /** The environment variables that can hold the key for this provider. */
  readonly keyVariables: readonly string[]
  readonly models: readonly string[]
}

/**
 * The providers that Mastra knows, each with the models that it still offers.
 *
 * @riviere-role external-client-service
 */
export function listMastraProviders(): readonly MastraProvider[] {
  return Object.entries(GatewayRegistry.getInstance().getProviders()).map(([id, provider]) => ({
    id,
    keyVariables: [provider.apiKeyEnvVar].flat(),
    models: provider.models.filter((model) => provider.deprecatedModels?.includes(model) !== true),
  }))
}
