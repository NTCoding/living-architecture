import type { GetAgentLastSeen } from '@software-factory/planning-use-cases'
import type { Context } from 'hono'
import { okResponse } from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface RuntimeEntrypointInput {
  readonly environment: 'sandbox' | 'repository'
  readonly readOnly: boolean
  readonly agentMode: 'connected' | 'pi'
  readonly getAgentLastSeen: GetAgentLastSeen
  readonly agentPresenceFilePath: string
}

/** @riviere-role http-entrypoint */
export function createRuntimeEntrypoint(
  input: RuntimeEntrypointInput,
): (context: Context) => Promise<Response> {
  return async (context) => {
    const { lastSeenAt } = await input.getAgentLastSeen.execute({
      recordFilePath: input.agentPresenceFilePath,
    })
    return okResponse(context, {
      environment: input.environment,
      readOnly: input.readOnly,
      agentMode: input.agentMode,
      agentLastSeenAt: lastSeenAt,
    })
  }
}
