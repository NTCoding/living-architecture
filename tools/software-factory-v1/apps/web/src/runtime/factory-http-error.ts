import { z } from 'zod'

const CONFLICT_STATUS = 409
const NOT_FOUND_STATUS = 404
const UNREADABLE_FAILURE_CODE = 'request-failed'

const errorResponseSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
})

/**
 * @riviere-role ui-client
 * A factory that is not listening, or that dropped the connection, answers nothing at all. Naming
 * that apart from the answers it does give lets a page wait for a factory that is starting instead
 * of reporting a record that is missing.
 */
export class FactoryUnreachableError extends Error {
  constructor(reason: string) {
    super('The factory has stopped. Start it again in the terminal.', { cause: reason })
    this.name = 'FactoryUnreachableError'
  }
}

/** @riviere-role ui-client */
export class FactoryHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'FactoryHttpError'
  }
}

/**
 * @riviere-role ui-client
 * Tells whether the factory itself wrote the failure. A proxy in front of a factory that is down
 * answers too, but its answer contains no failure that the page can read.
 */
export function isFailureFromFactory(error: unknown): boolean {
  return error instanceof FactoryHttpError && error.code !== UNREADABLE_FAILURE_CODE
}

type Parsed<T> =
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly issues: readonly string[] }

/** @riviere-role ui-client */
export function isConflictStatus(status: number): boolean {
  return status === CONFLICT_STATUS
}

/** @riviere-role ui-client */
export function isNotFoundStatus(status: number): boolean {
  return status === NOT_FOUND_STATUS
}

/** @riviere-role ui-client */
export function unwrap<T>(parsed: Parsed<T>, path: string): T {
  if (parsed.success) {
    return parsed.data
  }
  throw new FactoryHttpError(
    500,
    'invalid-response',
    `This page can’t read the answer of the factory (${path}: ${parsed.issues.join('; ')}).`,
  )
}

async function jsonOrUndefined(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return undefined
  }
}

/**
 * @riviere-role ui-client
 * The failure the factory named, read from the body it answered with, so the page can show the
 * sentence the server wrote instead of the status a fetch call reported.
 */
export async function readFailure(response: Response): Promise<FactoryHttpError> {
  const parsed = errorResponseSchema.safeParse(await jsonOrUndefined(response))
  if (!parsed.success) {
    return new FactoryHttpError(
      response.status,
      UNREADABLE_FAILURE_CODE,
      `The factory gave no reason (error ${String(response.status)}).`,
    )
  }
  return new FactoryHttpError(response.status, parsed.data.error.code, parsed.data.error.message)
}
