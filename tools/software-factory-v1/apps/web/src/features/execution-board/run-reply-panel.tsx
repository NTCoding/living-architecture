import type {
  ExecutionRunSummary,
  RunReply,
  RunReplyKind,
  RunWait,
  RunWaitKind,
} from '@software-factory/execution-telemetry-published-language'
import { useState, type ReactElement, type SyntheticEvent } from 'react'
import {
  Button,
  ErrorNotice,
  GlassPanel,
  MarkdownText,
  WorkingIndicator,
} from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'

/** @riviere-role ui-component */
export interface RunReplyPanelProps {
  readonly run: ExecutionRunSummary
  readonly wait: RunWait
}

type WrittenReplyKind = Extract<RunReplyKind, 'change' | 'answer'>

const HEADINGS: Readonly<Record<RunWaitKind, string>> = {
  plan: 'Do you approve this plan?',
  responses: 'Do you approve these responses?',
  question: 'The factory has a question',
  stopped: 'The factory stopped before it was done',
}

const WRITTEN_REPLY_WORDS: Readonly<
  Record<WrittenReplyKind, { readonly button: string; readonly label: string }>
> = {
  change: { button: 'Request changes', label: 'What has to change?' },
  answer: { button: 'Answer', label: 'Your answer' },
}

function WrittenReplyForm({
  kind,
  sending,
  onSend,
  onCancel,
}: Readonly<{
  readonly kind: WrittenReplyKind
  readonly sending: boolean
  readonly onSend: (text: string) => void
  readonly onCancel: () => void
}>): ReactElement {
  const [text, setText] = useState('')
  const fieldId = `run-reply-${kind}`

  function handleSubmit(event: SyntheticEvent): void {
    event.preventDefault()
    onSend(text.trim())
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <label htmlFor={fieldId} className="block text-[13px] font-semibold text-[var(--cad-ink)]">
        {WRITTEN_REPLY_WORDS[kind].label}
      </label>
      <textarea
        id={fieldId}
        rows={4}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
        }}
        className="w-full rounded-cad border border-[var(--cad-line)] bg-white px-3 py-2 text-[13px] text-[var(--cad-ink)]"
      />
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={sending || text.trim().length === 0}>
          {sending ? 'Sending…' : 'Send'}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

function ReplyButton({
  kind,
  sending,
  onReply,
  onWrite,
}: Readonly<{
  readonly kind: RunReplyKind
  readonly sending: boolean
  readonly onReply: (reply: RunReply) => void
  readonly onWrite: (kind: WrittenReplyKind) => void
}>): ReactElement {
  switch (kind) {
    case 'approve':
    case 'continue':
      return (
        <Button
          variant="primary"
          disabled={sending}
          onClick={() => {
            onReply({ kind })
          }}
        >
          {kind === 'approve' ? 'Approve' : 'Continue'}
        </Button>
      )
    case 'change':
    case 'answer':
      return (
        <Button
          disabled={sending}
          onClick={() => {
            onWrite(kind)
          }}
        >
          {WRITTEN_REPLY_WORDS[kind].button}
        </Button>
      )
  }
}

/**
 * Shows what a run waits for and sends the person's reply to it.
 * @riviere-role ui-component
 */
export function RunReplyPanel({ run, wait }: Readonly<RunReplyPanelProps>): ReactElement {
  const { client, notifyMutation } = useFactoryRuntime()
  const [writing, setWriting] = useState<WrittenReplyKind | undefined>(undefined)
  const [sending, setSending] = useState(false)
  const [refusal, setRefusal] = useState<string | undefined>(undefined)
  const [repliedAt, setRepliedAt] = useState<string | undefined>(undefined)

  if (repliedAt === run.updatedAt) {
    return (
      <GlassPanel elevated>
        <WorkingIndicator label="The factory works with your reply" />
      </GlassPanel>
    )
  }

  async function send(reply: RunReply): Promise<void> {
    setSending(true)
    setRefusal(undefined)
    try {
      const { number, runId, version } = wait
      await client.replyToRun({ seen: { number, runId, version }, reply })
      setRepliedAt(run.updatedAt)
      setWriting(undefined)
      notifyMutation()
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : 'The factory gave no reason.')
    } finally {
      setSending(false)
    }
  }

  return (
    <GlassPanel elevated>
      <section aria-label="Waiting for your reply" className="space-y-3">
        <h2 className="font-head text-[16px] font-bold text-[var(--cad-ink)]">
          {HEADINGS[wait.kind]}
        </h2>
        <div className="cad-paper-surface px-5 py-4">
          <MarkdownText markdown={wait.text} />
        </div>
        {refusal === undefined ? null : (
          <ErrorNotice title="Your reply was not sent" message={refusal} />
        )}
        {writing === undefined ? (
          <div className="flex flex-wrap items-center gap-2">
            {wait.replies.map((kind) => (
              <ReplyButton
                key={kind}
                kind={kind}
                sending={sending}
                onReply={(reply) => void send(reply)}
                onWrite={setWriting}
              />
            ))}
            {sending ? <WorkingIndicator label="Sending" /> : null}
          </div>
        ) : (
          <WrittenReplyForm
            kind={writing}
            sending={sending}
            onSend={(text) => void send({ kind: writing, text })}
            onCancel={() => {
              setWriting(undefined)
            }}
          />
        )}
      </section>
    </GlassPanel>
  )
}
