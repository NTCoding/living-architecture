import { z } from 'zod'

const FAILURE_SCHEMA = z.object({ name: z.string().min(1), url: z.string(), log: z.string() })

/** The reason of a failure is nearly always at the end of its log. */
const LAST_LINES = 60

/** A log can show its first error long before it ends, such as the one test that failed. */
const ERROR_WORDS = /error|fail|✖|×|✗/i
const LINES_AROUND_AN_ERROR = 3
const EARLIER_LINES = 120

const LINE_LENGTH = 300

const LEFT_OUT = '…'

type WrittenFailure = z.infer<typeof FAILURE_SCHEMA>

/**
 * A check of GitHub that failed, with the part of its log that says why.
 *
 * @riviere-role value-object
 */
export class CheckFailure {
  declare private readonly brand: 'CheckFailure'

  private constructor(private readonly written: WrittenFailure) {}

  static parse(value: WrittenFailure): CheckFailure {
    return new CheckFailure(FAILURE_SCHEMA.parse(value))
  }

  /** What an agent needs to find the cause. */
  text(): string {
    const { name, url, log } = this.written
    const title = `The check ${name} failed: ${url}`
    if (log.trim() === '') return `${title}\nGitHub has no log of this check.`
    return [title, 'The end of its log:', '<log>', ...excerptOf(log), '</log>'].join('\n')
  }
}

function excerptOf(log: string): readonly string[] {
  const lines = log
    .trimEnd()
    .split('\n')
    .map((line) => (line.length > LINE_LENGTH ? `${line.slice(0, LINE_LENGTH)}${LEFT_OUT}` : line))
  const end = Math.max(lines.length - LAST_LINES, 0)
  const errors = lines
    .slice(0, end)
    .flatMap((line, index) => (ERROR_WORDS.test(line) ? [index] : []))
  const earlier = lines
    .slice(0, end)
    .filter((_line, index) =>
      errors.some((error) => Math.abs(error - index) <= LINES_AROUND_AN_ERROR),
    )
    .slice(-EARLIER_LINES)
  return [...(earlier.length === 0 ? [] : [...earlier, LEFT_OUT]), ...lines.slice(end)]
}
