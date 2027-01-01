import { z } from 'zod'

const CHECK_NAME = 'CodeRabbit'

const COMMIT_STATUSES_SCHEMA = z.array(
  z.object({ context: z.string(), state: z.string(), description: z.string().nullable() }),
)

const RATE_LIMITED = /review rate limited|rate limited by coderabbit|rate limit exceeded/i

const SKIPPED = /reviews? skipped|skip review by coderabbit|reviews? paused/i

type NoticeStatus = 'reviewed' | 'rate-limited' | 'skipped' | 'not-reviewed'

/**
 * What CodeRabbit says about a review that it did, refuses to do or still works on.
 *
 * @riviere-role value-object
 */
export class CodeRabbitNotice {
  declare private readonly brand: 'CodeRabbitNotice'

  private constructor(
    private readonly noticeStatus: NoticeStatus,
    private readonly words: string | null,
  ) {}

  /** Reads the statuses of a commit. Null when CodeRabbit gave the commit no status. */
  static parseIfGiven(commitStatuses: unknown): CodeRabbitNotice | null {
    const given = COMMIT_STATUSES_SCHEMA.parse(commitStatuses).find(
      ({ context }) => context === CHECK_NAME,
    )
    if (given === undefined) return null
    const { state, description } = given
    if (state !== 'success') return new CodeRabbitNotice('not-reviewed', description)
    return new CodeRabbitNotice(refusalIn(description) ?? 'reviewed', description)
  }

  static fromComment(body: string): CodeRabbitNotice {
    return new CodeRabbitNotice(refusalIn(body) ?? 'not-reviewed', null)
  }

  status(): NoticeStatus {
    return this.noticeStatus
  }

  /** Whether nobody has to wait for CodeRabbit or change anything for it. */
  approves(): boolean {
    return this.noticeStatus !== 'not-reviewed'
  }

  /** Why CodeRabbit didn't review, or null when it did or when it gave no reason. */
  reason(): string | null {
    return this.noticeStatus === 'reviewed' ? null : this.words
  }
}

function refusalIn(text: string | null): 'rate-limited' | 'skipped' | null {
  if (text === null) return null
  if (RATE_LIMITED.test(text)) return 'rate-limited'
  return SKIPPED.test(text) ? 'skipped' : null
}
