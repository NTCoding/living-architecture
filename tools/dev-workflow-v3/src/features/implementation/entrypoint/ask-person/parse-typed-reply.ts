type PossibleReplies = readonly ('approve' | 'change' | 'answer' | 'continue')[]

type TypedReply =
  | { readonly kind: 'approve' }
  | { readonly kind: 'change'; readonly changes: string }
  | { readonly kind: 'answer'; readonly answer: string }
  | { readonly kind: 'continue' }

const AGREEMENTS = ['y', 'yes', 'approve', 'approved', 'continue']

const REFUSALS = ['n', 'no']

/**
 * Turns the line that a person typed into a reply that the run can use. Returns null when they
 * want to leave the run waiting.
 *
 * @riviere-role entrypoint-cli-input-parser
 */
export function parseTypedReply(typed: string | null, replies: PossibleReplies): TypedReply | null {
  if (typed === null) return null
  const words = typed.trim()
  const word = words.toLowerCase()
  if (words === '' || word === 'exit') return null
  const decision = replies.find((reply) => reply === 'approve' || reply === 'continue')
  if (decision !== undefined && REFUSALS.includes(word)) return null
  if (decision !== undefined && AGREEMENTS.includes(word)) return { kind: decision }
  return replies.includes('answer')
    ? { kind: 'answer', answer: words }
    : { kind: 'change', changes: words }
}
