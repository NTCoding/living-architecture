import type { Context } from 'hono'
import type { z } from 'zod'
import { errorResponse } from './http-responses'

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
