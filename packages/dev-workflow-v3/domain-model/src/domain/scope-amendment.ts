import { z } from 'zod'

const HEADING = '## Approved scope amendment'

const NEXT_HEADING = '\n## '

const CHANGES_SCHEMA = z.array(z.string().trim().min(1))

/**
 * What a person approved beyond the scope of the issue. The pull request body records it.
 *
 * @riviere-role value-object
 */
export class ScopeAmendment {
  declare private readonly brand: 'ScopeAmendment'

  private constructor(private readonly changes: readonly string[]) {}

  static parse(changes: readonly string[]): ScopeAmendment {
    return new ScopeAmendment(CHANGES_SCHEMA.parse(changes))
  }

  /** The body with the amendment added to it. The rest of the body stays as it is. */
  recordedIn(body: string): string {
    const missing = this.changes.filter((change) => !body.includes(`- ${change}`))
    if (missing.length === 0) return body
    const bullets = missing.map((change) => `- ${change}`).join('\n')
    const start = body.indexOf(HEADING)
    if (start === -1) return `${body.trimEnd()}\n\n${HEADING}\n\n${bullets}\n`
    const next = body.indexOf(NEXT_HEADING, start + HEADING.length)
    const end = next === -1 ? body.length : next
    return `${body.slice(0, end).trimEnd()}\n${bullets}\n${body.slice(end)}`
  }
}
