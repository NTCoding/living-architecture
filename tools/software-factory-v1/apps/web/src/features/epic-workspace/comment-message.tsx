import type { CommentMessageSnapshot } from '@software-factory/planning-published-language'
import { useLayoutEffect, useState, type ReactElement } from 'react'
import { DateText } from '../../design-system/primitives'

const AUTHOR_NAMES: Readonly<Record<CommentMessageSnapshot['author'], string>> = {
  agent: 'Agent',
  human: 'You',
}

/** @riviere-role ui-component */
export function commentAuthorName(author: CommentMessageSnapshot['author']): string {
  return AUTHOR_NAMES[author]
}

/** @riviere-role ui-component */
export interface CommentMessageProps {
  readonly message: CommentMessageSnapshot
  /** A long message shows its first lines only, until the person asks for all of it. */
  readonly shortened: boolean
  readonly onResized: () => void
}

/** @riviere-role ui-component */
export function CommentMessage({
  message,
  shortened,
  onResized,
}: Readonly<CommentMessageProps>): ReactElement {
  const [revealed, setRevealed] = useState(!shortened)
  const [holdsMoreLines, setHoldsMoreLines] = useState(false)
  const [messageBody, setMessageBody] = useState<HTMLParagraphElement | null>(null)

  useLayoutEffect(() => {
    if (messageBody === null || revealed) {
      return
    }
    const nextHoldsMoreLines = messageBody.scrollHeight > messageBody.clientHeight
    if (nextHoldsMoreLines === holdsMoreLines) {
      return
    }
    setHoldsMoreLines(nextHoldsMoreLines)
    onResized()
  })

  return (
    <div className="min-w-0 text-body text-[var(--cad-ink)]">
      <p className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">{commentAuthorName(message.author)}</span>
        <span className="text-small text-[var(--cad-ink-2)]">
          <DateText iso={message.createdAt} />
        </span>
      </p>
      <p
        ref={setMessageBody}
        data-testid={`thread-message-${message.id}`}
        className={revealed ? 'cad-comment-prose' : 'cad-comment-prose cad-comment-clamp-4'}
      >
        {message.body}
      </p>
      {holdsMoreLines ? (
        <button
          type="button"
          aria-expanded={revealed}
          onClick={() => {
            setRevealed((current) => !current)
            onResized()
          }}
          className="cursor-pointer text-body font-medium text-[var(--cad-blue-ink)] hover:underline"
        >
          {revealed ? 'Show less' : 'Show all'}
        </button>
      ) : null}
    </div>
  )
}
