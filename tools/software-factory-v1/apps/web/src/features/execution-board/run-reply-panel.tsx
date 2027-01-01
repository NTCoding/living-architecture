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
  FormField,
  LoadingState,
  MarkdownText,
  Panel,
  TextArea,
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
  question: 'The agents have a question for you',
  stopped: 'The agents stopped before they were done',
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
  readonly onCancel: (() => void) | undefined
}>): ReactElement {
  const [text, setText] = useState('')
  const fieldId = `run-reply-${kind}`

  function handleSubmit(event: SyntheticEvent): void {
    event.preventDefault()
    onSend(text.trim())
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <FormField id={fieldId} label={WRITTEN_REPLY_WORDS[kind].label}>
        <TextArea
          id={fieldId}
          rows={4}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
          }}
        />
      </FormField>
      <div className="flex gap-3">
        <Button type="submit" variant="primary" disabled={sending || text.trim().length === 0}>
          {sending ? 'Sending…' : 'Send'}
        </Button>
        {onCancel === undefined ? null : (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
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
  // A question has one reply, so its text field is there from the start.
  const onlyReply = wait.replies.length === 1 ? wait.replies[0] : undefined
  const firstForm = onlyReply === 'answer' ? onlyReply : undefined
  const [writing, setWriting] = useState<WrittenReplyKind | undefined>(firstForm)
  const [sending, setSending] = useState(false)
  const [refusal, setRefusal] = useState<string | undefined>(undefined)
  const [repliedAt, setRepliedAt] = useState<string | undefined>(undefined)

  if (repliedAt === run.updatedAt) {
    return <LoadingState label="The agents continue with your reply" />
  }

  async function send(reply: RunReply): Promise<void> {
    setSending(true)
    setRefusal(undefined)
    try {
      const { number, runId, version } = wait
      await client.replyToRun({ seen: { number, runId, version }, reply })
      setRepliedAt(run.updatedAt)
      setWriting(firstForm)
      notifyMutation()
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : 'The factory gave no reason.')
    } finally {
      setSending(false)
    }
  }

  return (
    <Panel padding="none">
      <section aria-label="Waiting for your reply">
        <h2 className="border-b border-[var(--cad-line)] px-5 py-4 font-head text-heading font-bold text-[var(--cad-ink)]">
          {HEADINGS[wait.kind]}
        </h2>
        <div className="max-w-[calc(75ch+40px)] px-5 py-5">
          <MarkdownText markdown={wait.text} />
        </div>
        <div className="sticky bottom-0 space-y-3 rounded-b-cad border-t border-[var(--cad-line)] bg-white px-5 py-4">
          {refusal === undefined ? null : (
            <ErrorNotice
              title="Your reply was not sent"
              message={refusal}
              action={
                <Button size="sm" onClick={notifyMutation}>
                  Load the ticket again
                </Button>
              }
            />
          )}
          {writing === undefined ? (
            <div className="flex flex-wrap items-center gap-3">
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
              onCancel={
                firstForm === undefined
                  ? () => {
                      setWriting(undefined)
                    }
                  : undefined
              }
            />
          )}
        </div>
      </section>
    </Panel>
  )
}
