const COMMIT_TYPES = [
  'build',
  'chore',
  'ci',
  'docs',
  'feat',
  'fix',
  'perf',
  'refactor',
  'revert',
  'style',
  'test',
]

const TYPE_WHEN_UNKNOWN = 'chore'

const LONGEST_TITLE = 100
const LONGEST_SCOPE = 20

const REPEATED_PREFIX = new RegExp(`^(?:${COMMIT_TYPES.join('|')})(?:\\([^)]*\\))?!?: *`, 'i')
const MARKS_AT_THE_END = ['.', ',', ';', ':', '-']
const FIRST_WORD = /^\S+/

/**
 * The title of a pull request as a conventional commit. It always passes the check of the
 * repository, because the code repairs what the writer got wrong.
 *
 * @riviere-role value-object
 */
export class PullRequestTitle {
  declare private readonly brand: 'PullRequestTitle'

  private constructor(private readonly title: string) {}

  static from(written: {
    readonly commitType: string
    readonly commitScope: string
    readonly subject: string
    readonly issueNumber: number
    readonly issueTitle: string
  }): PullRequestTitle {
    const scope = scopeFrom(written.commitScope)
    const type = typeFrom(written.commitType)
    const prefix = scope === '' ? `${type}: ` : `${type}(${scope}): `
    const [subject = `work on issue ${String(written.issueNumber)}`] = [
      written.subject,
      written.issueTitle,
    ]
      .map((text) => subjectFrom(text, LONGEST_TITLE - prefix.length))
      .filter((text) => text !== '')
    return new PullRequestTitle(`${prefix}${subject}`)
  }

  value(): string {
    return this.title
  }
}

function subjectFrom(text: string, longest: number): string {
  const line = text.trim().replaceAll(/\s+/g, ' ').replace(REPEATED_PREFIX, '')
  return withoutMarksAtTheEnd(cutBetween(' ', line, longest)).replace(FIRST_WORD, (word) =>
    word.toLowerCase(),
  )
}

function withoutMarksAtTheEnd(text: string): string {
  const line = text.trimEnd()
  return MARKS_AT_THE_END.some((mark) => line.endsWith(mark))
    ? withoutMarksAtTheEnd(line.slice(0, -1))
    : line
}

function typeFrom(text: string): string {
  return COMMIT_TYPES.find((type) => type === text.trim().toLowerCase()) ?? TYPE_WHEN_UNKNOWN
}

function scopeFrom(text: string): string {
  const slug = text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== '')
    .join('-')
  return cutBetween('-', slug, LONGEST_SCOPE)
}

/** Cuts a long text after its last whole word, or inside the word when it only has one. */
function cutBetween(separator: string, text: string, longest: number): string {
  if (text.length <= longest) return text
  const end = text.lastIndexOf(separator, longest)
  return text.slice(0, end > 0 ? end : longest)
}
