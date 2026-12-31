/** @riviere-role cli-error */
class SeveralReplies extends Error {
  constructor() {
    super('Give one reply: --approve, --changes or --answer.')
    this.name = 'SeveralReplies'
  }
}

/** @riviere-role cli-error */
class EmptyReply extends Error {
  constructor() {
    super("The text after --changes or --answer can't be empty.")
    this.name = 'EmptyReply'
  }
}

/** @riviere-role entrypoint-cli-input-parser-input */
export interface ReplyOptions {
  readonly approve?: boolean
  readonly changes?: string
  readonly answer?: string
}

type ReplyFromOptions =
  | { readonly kind: 'approve' }
  | { readonly kind: 'change'; readonly changes: string }
  | { readonly kind: 'answer'; readonly answer: string }

/**
 * The reply in the options, or null when the person gave none.
 *
 * @riviere-role entrypoint-cli-input-parser
 */
export function parseReplyOptions(options: ReplyOptions): ReplyFromOptions | null {
  const { approve, changes, answer } = options
  if (changes?.trim() === '' || answer?.trim() === '') throw new EmptyReply()
  const replies: readonly ReplyFromOptions[] = [
    ...(approve === true ? [{ kind: 'approve' } as const] : []),
    ...(changes === undefined ? [] : [{ kind: 'change', changes } as const]),
    ...(answer === undefined ? [] : [{ kind: 'answer', answer } as const]),
  ]
  if (replies.length > 1) throw new SeveralReplies()
  return replies[0] ?? null
}
