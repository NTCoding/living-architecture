import { z } from 'zod'
import { CommentMarker } from './comment-marker'

const CODERABBIT_LOGINS: readonly string[] = ['coderabbitai', 'coderabbitai[bot]']

/** The people who may direct the factory. Anyone may comment on a public pull request. */
const TRUSTED_ASSOCIATIONS: readonly string[] = ['OWNER', 'MEMBER', 'COLLABORATOR']

const HEADLINE_LENGTH = 160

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

  /** The first line that a reader sees, short enough for a list. */
  headline(): string {
    const text = this.marker().textAfter(this.written.body)
    const line =
      text
        .split('\n')
        .find((candidate) => candidate.trim() !== '' && !candidate.startsWith('<!--')) ?? 'No text.'
    return line.length > HEADLINE_LENGTH ? `${line.slice(0, HEADLINE_LENGTH)}…` : line.trim()
  }

  private isTrusted(): boolean {
    return (
      this.written.writtenByThisAccount || TRUSTED_ASSOCIATIONS.includes(this.written.association)
    )
  }
}
