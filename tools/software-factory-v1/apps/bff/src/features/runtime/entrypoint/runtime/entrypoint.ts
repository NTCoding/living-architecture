import type { Context } from 'hono'
import { okResponse } from '../../../../infra/http/http-responses'

/** @riviere-role command-use-case-input */
export interface RuntimeEntrypointInput {
  readonly environment: 'sandbox' | 'repository'
  readonly readOnly: boolean
}

/** @riviere-role http-entrypoint */
export function createRuntimeEntrypoint(
  input: RuntimeEntrypointInput,
): (context: Context) => Response {
  return (context) =>
    okResponse(context, {
      environment: input.environment,
      readOnly: input.readOnly,
    })
}
