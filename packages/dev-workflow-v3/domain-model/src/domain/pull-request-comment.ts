import { z } from 'zod'
import { CommentMarker } from './comment-marker'

const CODERABBIT_LOGINS: readonly string[] = ['coderabbitai', 'coderabbitai[bot]']

/** The people who may direct the factory. Anyone may comment on a public pull request. */
const TRUSTED_ASSOCIATIONS: readonly string[] = ['OWNER', 'MEMBER', 'COLLABORATOR']

const HEADLINE_LENGTH = 160

/** A title of CodeRabbit is a line with only bold text, in Markdown or in the HTML of a review. */
const TITLES: readonly RegExp[] = [
  /^\*\*([^*<][^*]*)\*\*$/,
  /^(?:<li>)?<div><strong>(.+)<\/strong><\/div>$/,
]

/** A line that starts with HTML has the badges of CodeRabbit or something hidden. */
const HTML_LINE = /^(?:\*\*)?</

const HEADING_MARK = /^#{1,6} /

const LINK = /\[([^[\]]*)\]\([^()]*\)/g

const COMMENT_SCHEMA = z.object({
  id: z.number().int().positive(),
  author: z.string().min(1).nullable(),
  isBot: z.boolean(),
  association: z.string(),
  writtenByThisAccount: z.boolean(),
  body: z.string(),
  url: z.string(),
  writtenAt: z.string(),
})

type WrittenComment = z.infer<typeof COMMENT_SCHEMA>

/** @riviere-role value-object */
export class PullRequestComment {
  declare private readonly brand: 'PullRequestComment'

  private constructor(private readonly written: WrittenComment) {}

  static parse(value: unknown): PullRequestComment {
    return new PullRequestComment(COMMENT_SCHEMA.parse(value))
  }

  id(): number {
    return this.written.id
  }

  body(): string {
    return this.written.body
  }

  url(): string {
    return this.written.url
  }

  writtenAt(): string {
    return this.written.writtenAt
  }

  marker(): CommentMarker {
    return CommentMarker.parse(this.written.body)
  }

  /** Text that looks like the factory wrote it only counts when a trusted account posted it. */
  writer(): 'agent' | 'coderabbit' | 'person' | 'bot' | 'outsider' {
    if (this.isFromCodeRabbit()) return 'coderabbit'
    if (this.written.isBot) return 'bot'
    if (!this.isTrusted()) return 'outsider'
    return this.marker().kind() === 'none' ? 'person' : 'agent'
  }

  /** Whether the factory already posted this text. GitHub removes white space around a comment. */
  isFromFactoryWith(text: string): boolean {
    return this.writer() === 'agent' && this.written.body.trim() === text.trim()
  }

  isFromCodeRabbit(): boolean {
    return this.written.author !== null && CODERABBIT_LOGINS.includes(this.written.author)
  }

  /** The name a reader knows the writer by. */
  raisedBy(): string {
    switch (this.writer()) {
      case 'coderabbit':
        return 'coderabbit'
      case 'agent':
        return this.marker().reviewer() ?? 'dev-workflow-v3'
      case 'person':
      case 'bot':
      case 'outsider':
        return this.author()
    }
  }

  author(): string {
    return this.written.author ?? 'a deleted account'
  }

  /** The title of a CodeRabbit comment or the first line that a reader sees, short enough for a list. */
  headline(): string {
    const lines = this.marker()
      .textAfter(this.written.body)
      .split('\n')
      .map((line) => line.trim())
    const title = this.isFromCodeRabbit() ? titleIn(lines) : undefined
    const line = title ?? firstVisibleLineIn(lines) ?? 'No text.'
    return line.length > HEADLINE_LENGTH ? `${line.slice(0, HEADLINE_LENGTH)}…` : line
  }

  private isTrusted(): boolean {
    return (
      this.written.writtenByThisAccount || TRUSTED_ASSOCIATIONS.includes(this.written.association)
    )
  }
}

function titleIn(lines: readonly string[]): string | undefined {
  return lines
    .flatMap((line) => TITLES.map((title) => title.exec(line)?.[1]))
    .find((title) => title !== undefined)
    ?.replaceAll(/<\/?code>/g, '`')
}

function firstVisibleLineIn(lines: readonly string[]): string | undefined {
  return lines
    .find((line) => line !== '' && !HTML_LINE.test(line))
    ?.replace(HEADING_MARK, '')
    .replaceAll(LINK, '$1')
}
