import type { TranscriptMessage } from '@software-factory/execution-telemetry-published-language'
import { ChevronRight } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { DateText, MarkdownText } from '../../design-system/primitives'
import { answerFieldsIn, previewOf } from './agent-answer'
import { AgentAnswerFields } from './agent-answer-fields'
import { agentName } from './agent-names'

/** @riviere-role ui-component */
export interface RunConversationProps {
  readonly messages: readonly TranscriptMessage[]
}

function MessageBody({ content }: Readonly<{ readonly content: string }>): ReactElement {
  const fields = answerFieldsIn(content)
  return (
    <div className="max-h-[70vh] overflow-y-auto border-t border-[var(--cad-line-soft)] bg-[var(--cad-paper)] py-5 pr-5 pl-[52px]">
      <div className="max-w-[80ch]">
        {fields === undefined ? (
          <MarkdownText markdown={content} />
        ) : (
          <AgentAnswerFields fields={fields} />
        )}
      </div>
    </div>
  )
}

function Message({ message }: Readonly<{ readonly message: TranscriptMessage }>): ReactElement {
  const [open, setOpen] = useState(false)
  const agent = agentName(message.agentId)
  return (
    <li className="border-b border-[var(--cad-line-soft)] last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setOpen((current) => !current)
        }}
        className="grid w-full cursor-pointer grid-cols-[16px_180px_minmax(0,1fr)_auto] items-start gap-x-4 px-5 py-3 text-left text-body hover:bg-[var(--cad-paper)]"
      >
        <ChevronRight
          size={16}
          aria-hidden="true"
          className={`mt-[3px] text-[var(--cad-ink-3)] transition-transform ${open ? 'rotate-90' : ''}`}
        />
        <span>
          <span className="block font-semibold text-[var(--cad-ink)]">{agent}</span>
          <span className="block text-small text-[var(--cad-ink-2)]">
            {message.role === 'assistant' ? 'answers' : 'gets a task'}
          </span>
        </span>
        <span className="truncate text-[var(--cad-ink)]">
          {open ? null : previewOf(message.content)}
        </span>
        <span className="text-small text-[var(--cad-ink-2)]">
          <DateText iso={message.createdAt} />
        </span>
      </button>
      {open ? <MessageBody content={message.content} /> : null}
    </li>
  )
}

/**
 * What the agents were asked and what they answered. A message can be as long as a book, so it
 * shows its first words until the person opens it.
 * @riviere-role ui-component
 */
export function RunConversation({ messages }: Readonly<RunConversationProps>): ReactElement {
  return (
    <ol className="m-0 list-none border-t border-[var(--cad-line)] p-0">
      {messages.map((message, index) => (
        <Message
          key={`${message.agentId}-${message.createdAt}-${String(index)}`}
          message={message}
        />
      ))}
    </ol>
  )
}
