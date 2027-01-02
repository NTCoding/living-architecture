/** @riviere-role cli-error */
class SeveralReplies extends Error {
  constructor() {
    super('Give one reply: --approve, --answer or --skip.')
    this.name = 'SeveralReplies'
  }
}

/** @riviere-role cli-error */
class EmptyReply extends Error {
  constructor() {
    super("The text after --answer can't be empty.")
    this.name = 'EmptyReply'
  }
}

/** @riviere-role cli-error */
class UnknownConversation extends Error {
  constructor(typed: string) {
    super(`--conversation needs the number of a conversation and an --answer. Got "${typed}".`)
    this.name = 'UnknownConversation'
  }
}

/** @riviere-role entrypoint-cli-input-parser-input */
export interface ReplyOptions {
  readonly approve?: boolean
  readonly answer?: string
  readonly conversation?: string
  readonly skip?: boolean
}

type ReplyFromOptions =
  | { readonly kind: 'approve' }
  | {
      readonly kind: 'answer'
      readonly answer: string
      readonly conversation: number | null
    }
  | { readonly kind: 'skip' }

/**
 * The reply in the options, or null when the person gave none.
 *
 * @riviere-role entrypoint-cli-input-parser
 */
export function parseReplyOptions(options: ReplyOptions): ReplyFromOptions | null {
  const { approve, answer, skip } = options
  if (answer?.trim() === '') throw new EmptyReply()
  const conversation = conversationOf(options)
  const replies: readonly ReplyFromOptions[] = [
    ...(approve === true ? [{ kind: 'approve' } as const] : []),
    ...(answer === undefined ? [] : [{ kind: 'answer', answer, conversation } as const]),
    ...(skip === true ? [{ kind: 'skip' } as const] : []),
  ]
  if (replies.length > 1) throw new SeveralReplies()
  return replies[0] ?? null
}

function conversationOf({ answer, conversation }: ReplyOptions): number | null {
  if (conversation === undefined) return null
  if (answer === undefined || !/^[1-9]\d*$/.test(conversation)) {
    throw new UnknownConversation(conversation)
  }
  return Number(conversation)
}
