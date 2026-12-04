import type { Context } from 'hono'
import { okResponse } from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface RuntimeEntrypointInput {
  readonly environment: 'sandbox' | 'repository'
  readonly readOnly: boolean
  readonly agentMode: 'connected' | 'pi'
  readonly agentLastSeenAt: string | null
}

/** @riviere-role http-entrypoint */
export function createRuntimeEntrypoint(
  input: RuntimeEntrypointInput,
): (context: Context) => Response {
  return (context) =>
    okResponse(context, {
      environment: input.environment,
      readOnly: input.readOnly,
      agentMode: input.agentMode,
      agentLastSeenAt: input.agentLastSeenAt,
    })
}
