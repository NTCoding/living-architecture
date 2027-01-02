import type { z } from 'zod'

const LETTERS_AFTER_A_BACKSLASH = '"\\/bfnrtu'

/** @riviere-role external-client-model */
export type AgentAnswer =
  | { readonly kind: 'data'; readonly data: unknown }
  | { readonly kind: 'unusable'; readonly reason: string }

/**
 * Reads the data that an agent wrote as JSON. A second model could turn the text into data too, but
 * it shortens a long answer without telling anybody.
 *
 * @riviere-role external-client-service
 */
export function readAgentAnswer(schema: z.ZodType<unknown>, text: string): AgentAnswer {
  try {
    const data: unknown = JSON.parse(withValidEscapes(jsonObjectIn(text)))
    const check = schema.safeParse(data)
    return check.success
      ? { kind: 'data', data }
      : { kind: 'unusable', reason: check.error.issues.map(reasonOf).join('\n') }
  } catch (error) {
    return { kind: 'unusable', reason: String(error) }
  }
}

/** Models put the object in a code block or write a few words around it. */
function jsonObjectIn(text: string): string {
  return text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)
}

/** Models write \` for a backtick, which JSON doesn't allow. The backslash has no meaning there. */
function withValidEscapes(json: string): string {
  return json.replaceAll(/\\(.)/gs, (pair, next: string) =>
    LETTERS_AFTER_A_BACKSLASH.includes(next) ? pair : next,
  )
}

function reasonOf(issue: z.ZodIssue): string {
  return `${issue.path.join('.')}: ${issue.message}`
}
