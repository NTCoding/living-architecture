import type {
  AgentConversation,
  RunReply,
  RunReplyKind,
} from '@software-factory/execution-telemetry-published-language'
import { useState, type ReactElement, type SyntheticEvent } from 'react'
import { Button, ErrorNotice } from '../../design-system/primitives'
import type { RunReplySender } from './use-run-reply'

/** @riviere-role ui-component */
export interface ConversationReplyProps {
  readonly conversation: AgentConversation
  readonly number: number
  readonly replies: readonly RunReplyKind[]
  readonly sender: RunReplySender
}

const DECISIONS: readonly {
  readonly reply: Exclude<RunReply, { kind: 'answer' }>
  readonly label: string
}[] = [
  { reply: { kind: 'approve' }, label: 'Approve' },
  { reply: { kind: 'continue' }, label: 'Continue' },
  { reply: { kind: 'skip' }, label: 'Go on without it' },
]

/**
 * Where the person answers an agent or asks it something first.
 * @riviere-role ui-component
 */
export function ConversationReply({
  conversation,
  number,
  replies,
  sender,
}: Readonly<ConversationReplyProps>): ReactElement {
  const [text, setText] = useState('')
  const decisions = DECISIONS.filter(({ reply }) => replies.includes(reply.kind))
  const canWrite = replies.includes('answer')

  async function send(reply: RunReply): Promise<void> {
    const isSent = await sender.send(reply, number)
    if (isSent) {
      setText('')
    }
  }

  function handleSubmit(event: SyntheticEvent): void {
    event.preventDefault()
    void send({ kind: 'answer', text: text.trim(), conversation: number })
  }

  return (
    <form onSubmit={handleSubmit}>
      {canWrite ? (
        <textarea
          aria-label="Your message"
          rows={2}
          value={text}
          placeholder={
            conversation.kind === 'approval'
              ? 'Ask for changes, or ask the agent something first'
              : 'Answer, or ask the agent something first'
          }
          onChange={(event) => {
            setText(event.target.value)
          }}
          className="block w-full rounded-cad border border-[var(--cad-line)] bg-white px-3 py-2 text-[13px] text-[var(--cad-ink)]"
        />
      ) : null}
      {sender.refusal === undefined ? null : (
        <div className="mt-2">
          <ErrorNotice title="Your message was not sent" message={sender.refusal} />
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {decisions.map(({ reply, label }, index) => (
          <Button
            key={reply.kind}
            variant={index === 0 ? 'primary' : 'secondary'}
            disabled={sender.sending}
            onClick={() => void send(reply)}
          >
            {label}
          </Button>
        ))}
        {canWrite ? (
          <Button
            type="submit"
            variant={decisions.length === 0 ? 'primary' : 'secondary'}
            disabled={sender.sending || text.trim() === ''}
          >
            {sender.sending ? 'Sending…' : 'Send'}
          </Button>
        ) : null}
      </div>
    </form>
  )
}
