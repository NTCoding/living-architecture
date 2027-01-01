import type {
  AgentConversation,
  ConversationKind,
  ConversationMessage,
  ExecutionRunSummary,
} from '@software-factory/execution-telemetry-published-language'
import { Check, ClipboardCheck, Lightbulb, TriangleAlert, type LucideIcon } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { MarkdownText, WorkingIndicator } from '../../design-system/primitives'
import { CollapsedSection, Toggle } from './collapsed-section'
import { ConversationReply } from './conversation-reply'
import { formatTimeOfDay } from './format-time'
import { openConversationsOf } from './open-conversations'
import { useRunReply, type RunReplySender } from './use-run-reply'

/** @riviere-role ui-component */
export interface AgentConversationsProps {
  readonly run: ExecutionRunSummary
}

type ConversationState = 'unresolved' | 'answered' | 'resolved'

interface KindLook {
  readonly words: string
  readonly icon: LucideIcon
  readonly iconClasses: string
}

const LOOK_BY_KIND: Readonly<Record<ConversationKind, KindLook>> = {
  problem: {
    words: 'Problem',
    icon: TriangleAlert,
    iconClasses: 'text-[var(--cad-crimson-ink)]',
  },
  idea: { words: 'Idea', icon: Lightbulb, iconClasses: 'text-[var(--cad-blue-ink)]' },
  improvement: {
    words: 'Improvement',
    icon: Lightbulb,
    iconClasses: 'text-[var(--cad-blue-ink)]',
  },
  approval: {
    words: 'Request for approval',
    icon: ClipboardCheck,
    iconClasses: 'text-[var(--cad-blue-ink)]',
  },
}

const STATE_CLASSES: Readonly<Record<ConversationState, string>> = {
  unresolved: 'font-semibold text-[var(--cad-crimson-ink)]',
  answered: 'font-semibold text-[var(--cad-blue-ink)]',
  resolved: 'text-[var(--cad-ink-2)]',
}

function stateOf(conversation: AgentConversation): ConversationState {
  if (conversation.resolved) {
    return 'resolved'
  }
  return conversation.messages.at(-1)?.from === 'person' ? 'answered' : 'unresolved'
}

function Message({
  message,
  agent,
}: Readonly<{ readonly message: ConversationMessage; readonly agent: string }>): ReactElement {
  const fromPerson = message.from === 'person'
  return (
    <li className="grid grid-cols-[48px_96px_1fr] gap-x-3 border-t border-[var(--cad-line-soft)] py-2.5 text-[13px]">
      <span className="font-mono text-[11px] leading-5 text-[var(--cad-ink-2)]">
        {formatTimeOfDay(message.at)}
      </span>
      <span
        className={`font-mono text-[11px] leading-5 font-semibold uppercase ${fromPerson ? 'text-[var(--cad-ink)]' : 'text-[var(--cad-blue-ink)]'}`}
      >
        {fromPerson ? 'You' : agent}
      </span>
      {fromPerson ? (
        <p className="cad-prose-measure leading-5 break-words whitespace-pre-wrap text-[var(--cad-ink)]">
          {message.text}
        </p>
      ) : (
        <div className="cad-prose-measure break-words [&_.cad-markdown]:text-[13px]! [&_.cad-markdown]:leading-5!">
          <MarkdownText markdown={message.text} />
        </div>
      )}
    </li>
  )
}

function ConversationDetails({
  conversation,
  run,
  sender,
}: Readonly<{
  readonly conversation: AgentConversation
  readonly run: ExecutionRunSummary
  readonly sender: RunReplySender
}>): ReactElement {
  const { context, request, needs, messages, raisedBy, number } = conversation
  const takesReply = number !== undefined && run.waitsFor !== undefined && sender.sent === undefined
  return (
    <div className="pt-2 pb-1 pl-[49.25px]">
      <div className="cad-prose-measure">
        <MarkdownText markdown={context} />
      </div>
      <p className="mt-4 font-head text-[16px] leading-6 font-bold text-[var(--cad-ink)]">
        {request}
      </p>
      <p className="mt-0.5 text-[13px] leading-5 text-[var(--cad-ink)]">{needs}</p>
      {messages.length === 0 ? null : (
        <ol aria-label="Conversation with the agent" className="mt-3 mb-1 list-none p-0">
          {messages.map((message) => (
            <Message key={`${message.at}-${message.from}`} message={message} agent={raisedBy} />
          ))}
        </ol>
      )}
      <div className="mt-3">
        {takesReply ? (
          <ConversationReply
            conversation={conversation}
            number={number}
            replies={run.waitsFor.replies}
            sender={sender}
          />
        ) : null}
        {stateOf(conversation) === 'answered' ? (
          <WorkingIndicator
            label={
              sender.sent?.isDecision === true
                ? 'The run carries on'
                : 'The agent is reading your message'
            }
          />
        ) : null}
      </div>
    </div>
  )
}

function ConversationRow({
  conversation,
  run,
  sender,
}: Readonly<{
  readonly conversation: AgentConversation
  readonly run: ExecutionRunSummary
  readonly sender: RunReplySender
}>): ReactElement {
  const [open, setOpen] = useState(false)
  const state = stateOf(conversation)
  const look = LOOK_BY_KIND[conversation.kind]
  const Icon = state === 'resolved' ? Check : look.icon
  const iconClasses = state === 'resolved' ? 'text-[var(--cad-teal-ink)]' : look.iconClasses
  return (
    <li className="border-t border-[var(--cad-line-soft)] py-2.5">
      <Toggle
        open={open}
        onToggle={() => {
          setOpen(!open)
        }}
      >
        <Icon size={15} aria-hidden="true" className={`shrink-0 ${iconClasses}`} />
        <span className="flex flex-wrap items-baseline gap-x-3 text-[13px] leading-5 text-[var(--cad-ink)]">
          <span className="font-semibold">{conversation.title}</span>
          <span className={`font-mono text-[11px] ${STATE_CLASSES[state]}`}>{state}</span>
          <span className="text-[var(--cad-ink-2)]">
            {`${look.words} from the ${conversation.raisedBy}`}
          </span>
        </span>
      </Toggle>
      {open ? <ConversationDetails conversation={conversation} run={run} sender={sender} /> : null}
    </li>
  )
}

/** The conversation with the message that the person just sent, until the run has it too. */
function withSentMessage(
  conversation: AgentConversation,
  sent: RunReplySender['sent'],
): AgentConversation {
  if (sent === undefined || conversation.number !== sent.conversation) {
    return conversation
  }
  return {
    ...conversation,
    messages: [...conversation.messages, { from: 'person', text: sent.text, at: sent.at }],
  }
}

/** A newer conversation can have the same title, and it always comes before the older ones. */
function keyOf(
  { raisedBy, title }: AgentConversation,
  older: readonly AgentConversation[],
): string {
  const sameTitle = older.filter((each) => each.raisedBy === raisedBy && each.title === title)
  return `${raisedBy}-${title}-${String(sameTitle.length)}`
}

/**
 * Everything that the agents raised about a ticket, and where the person talks with them.
 * @riviere-role ui-component
 */
export function AgentConversations({ run }: Readonly<AgentConversationsProps>): ReactElement {
  const sender = useRunReply(run)
  const open = openConversationsOf(run).filter(
    (conversation) => conversation.number !== sender.sent?.conversation,
  ).length
  return (
    <CollapsedSection
      title="Agent conversations"
      status={
        <span
          className={`font-mono text-[11px] ${open === 0 ? 'text-[var(--cad-ink-2)]' : 'font-semibold text-[var(--cad-crimson-ink)]'}`}
        >
          {String(open)} unresolved
        </span>
      }
    >
      {run.conversations.length === 0 ? (
        <p className="text-[13px] text-[var(--cad-ink-2)]">No agent has asked you anything.</p>
      ) : (
        <ul className="list-none p-0">
          {run.conversations.map((conversation, position) => (
            <ConversationRow
              key={keyOf(conversation, run.conversations.slice(position + 1))}
              conversation={withSentMessage(conversation, sender.sent)}
              run={run}
              sender={sender}
            />
          ))}
        </ul>
      )}
    </CollapsedSection>
  )
}
