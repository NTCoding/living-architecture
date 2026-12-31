import type { Context } from 'hono'
import type { z } from 'zod'

type FactoryHttpErrorStatus = 400 | 404 | 409 | 500 | 503

/** @riviere-role http-response-formatter */
export function okResponse(context: Context, body: unknown): Response {
  return context.json(body, 200)
}

/** @riviere-role http-response-formatter */
export function errorResponse(
  context: Context,
  status: FactoryHttpErrorStatus,
  code: string,
  message: string,
): Response {
  return context.json({ error: { code, message } }, status)
}

/** @riviere-role http-response-formatter */
export function unexpectedErrorResponse(context: Context, error: unknown): Response {
  const message = error instanceof Error ? error.message : 'Unknown factory failure.'
  return errorResponse(context, 500, 'internal-error', message)
}

/** @riviere-role http-response-formatter */
export function readOnlyResponse(context: Context): Response {
  return errorResponse(
    context,
    409,
    'read-only',
    'The factory runs in read only mode, so this change was not applied.',
  )
}

/** @riviere-role http-response-formatter */
export function unavailableResponse(context: Context, message: string): Response {
  return errorResponse(context, 503, 'unavailable', message)
}

/** @riviere-role http-response-formatter */
export function notFoundResponse(context: Context, message: string): Response {
  return errorResponse(context, 404, 'not-found', message)
}

/** @riviere-role http-response-formatter */
export function conflictResponse(context: Context, message: string): Response {
  return errorResponse(context, 409, 'conflict', message)
}

/**
 * @riviere-role http-response-formatter
 * Another write to the same epic landed first. Nothing of this change was applied, so the sender
 * can send the same change again.
 */
export function epicChangedResponse(context: Context, message: string): Response {
  return errorResponse(context, 409, 'epic-changed', message)
}

type ValidatedBody<T> =
  | { readonly valid: true; readonly value: T }
  | { readonly valid: false; readonly response: Response }

/** @riviere-role http-response-formatter */
export async function readValidatedBody<T>(
  context: Context,
  schema: z.ZodType<T>,
): Promise<ValidatedBody<T>> {
  const body = await readJson(context)
  const parsed = schema.safeParse(body)
  if (parsed.success) {
    return { valid: true, value: parsed.data }
  }
  const issues = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ')
  return { valid: false, response: errorResponse(context, 400, 'invalid-body', issues) }
}

async function readJson(context: Context): Promise<unknown> {
  try {
    return await context.req.json()
  } catch {
    return undefined
  }
}

type RequiredParameter =
  | { readonly found: true; readonly value: string }
  | { readonly found: false; readonly response: Response }

/** @riviere-role http-response-formatter */
export function readRequiredParameter(context: Context, name: string): RequiredParameter {
  const value = context.req.param(name)
  if (value === undefined) {
    return {
      found: false,
      response: errorResponse(context, 400, 'missing-parameter', `The route needs a ${name}.`),
    }
  }
  return { found: true, value }
}
