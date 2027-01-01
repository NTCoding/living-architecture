import type {
  ExecutionRunSummary,
  RunReply,
} from '@software-factory/execution-telemetry-published-language'
import { useState } from 'react'
import { useFactoryRuntime } from '../../runtime/factory-context'

/** @riviere-role ui-state-hook */
export interface SentMessage {
  readonly conversation: number
  readonly text: string
  /** Whether the run carries on without an answer from the agent, such as after an approval. */
  readonly isDecision: boolean
  readonly at: string
}

/** @riviere-role ui-state-hook */
export interface RunReplySender {
  readonly sending: boolean
  readonly refusal: string | undefined
  /** What the person sent since the newest reading of the run, so the page shows it right away. */
  readonly sent: SentMessage | undefined
  readonly send: (reply: RunReply, conversation: number) => Promise<boolean>
}

/** The words of a reply in the conversation. They are the same as the ones that the factory records. */
function wordsOf(reply: RunReply): string {
  switch (reply.kind) {
    case 'answer':
      return reply.text
    case 'approve':
      return 'Approved.'
    case 'continue':
      return 'Carry on.'
    case 'skip':
      return 'Go on without it.'
  }
}

/** @riviere-role ui-state-hook */
export function useRunReply(run: ExecutionRunSummary): RunReplySender {
  const { client, notifyMutation } = useFactoryRuntime()
  const [sending, setSending] = useState(false)
  const [refusal, setRefusal] = useState<string | undefined>(undefined)
  const [sent, setSent] = useState<(SentMessage & { readonly to: string }) | undefined>(undefined)

  async function send(reply: RunReply, conversation: number): Promise<boolean> {
    if (run.waitsFor === undefined) {
      return false
    }
    const { number, runId, version } = run.waitsFor
    setSending(true)
    setRefusal(undefined)
    try {
      await client.replyToRun({ seen: { number, runId, version }, reply })
      setSent({
        conversation,
        text: wordsOf(reply),
        isDecision: reply.kind !== 'answer',
        at: new Date().toISOString(),
        to: run.updatedAt,
      })
      notifyMutation()
      return true
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : 'The factory gave no reason.')
      return false
    } finally {
      setSending(false)
    }
  }

  return { sending, refusal, sent: sent?.to === run.updatedAt ? sent : undefined, send }
}
