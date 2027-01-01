import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import { useEffect, useState, type ReactElement } from 'react'
import { ErrorNotice } from '../../design-system/primitives'
import type { FactoryClient } from '../../runtime/factory-client'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { formatDuration, formatTimeOfDay } from './format-time'

type DetailsKind = 'transcripts' | 'tools' | 'spans'

const TABS: readonly { readonly kind: DetailsKind; readonly label: string }[] = [
  { kind: 'transcripts', label: 'Agent Transcripts' },
  { kind: 'tools', label: 'Tool Calls' },
  { kind: 'spans', label: 'Spans & Tokens' },
]

const EMPTY_CAPTIONS: Readonly<Record<DetailsKind, string>> = {
  transcripts: 'No agent said anything yet.',
  tools: 'No agent used a tool yet.',
  spans: 'No agent finished any work yet.',
}

type Details =
  | { readonly kind: 'transcripts'; readonly value: RunTranscripts | null }
  | { readonly kind: 'tools'; readonly value: RunToolCalls | null }
  | { readonly kind: 'spans'; readonly value: RunSpansAndTokens | null }

const ROW_CLASSES = 'border-t border-[var(--cad-line-soft)] py-2.5 first:border-t-0'
const SPAN_ROW_CLASSES = `grid grid-cols-[minmax(0,240px)_90px_120px] gap-x-3 font-mono text-[11px] leading-5 ${ROW_CLASSES}`

/** @riviere-role ui-component */
export interface TechnicalDetailsProps {
  /** A new reading of the run also reads the open tab again, because its agents can still work. */
  readonly run: ExecutionRunSummary
}

function Caption({ text }: Readonly<{ readonly text: string }>): ReactElement {
  return <p className="py-2.5 text-[13px] text-[var(--cad-ink-2)]">{text}</p>
}

function Transcripts({ messages }: Readonly<Pick<RunTranscripts, 'messages'>>): ReactElement {
  return (
    <ol aria-label="What the agents said" className="list-none p-0">
      {messages
        .map((message, index) => (
          <li
            key={`${message.createdAt}-${String(index)}`}
            className={`grid grid-cols-[48px_136px_1fr] gap-x-3 text-[13px] ${ROW_CLASSES}`}
          >
            <span className="font-mono text-[11px] leading-5 text-[var(--cad-ink-2)]">
              {formatTimeOfDay(message.createdAt)}
            </span>
            <span className="font-mono text-[11px] leading-5 font-semibold break-words text-[var(--cad-blue-ink)] uppercase">
              {message.agentId}
            </span>
            <p className="cad-prose-measure min-w-0 leading-5 break-words whitespace-pre-wrap text-[var(--cad-ink)]">
              {message.content}
            </p>
          </li>
        ))
        .toReversed()}
    </ol>
  )
}

function formatCallDuration(milliseconds: number | undefined): string {
  if (milliseconds === undefined) {
    return 'running'
  }
  return milliseconds >= 1000
    ? `${(milliseconds / 1000).toFixed(1)}s`
    : `${String(Math.round(milliseconds))}ms`
}

function ToolCalls({ calls }: Readonly<Pick<RunToolCalls, 'calls'>>): ReactElement {
  return (
    <ol aria-label="Tools that the agents used" className="list-none p-0">
      {calls.toReversed().map((call) => (
        <li
          key={call.index}
          className={`grid grid-cols-[48px_56px_136px_1fr] gap-x-3 font-mono text-[11px] leading-5 ${ROW_CLASSES}`}
        >
          <span className="text-[var(--cad-ink-2)]">{formatTimeOfDay(call.startedAt)}</span>
          <span className="text-[var(--cad-ink-2)]">{formatCallDuration(call.durationMs)}</span>
          <span className="font-semibold break-words text-[var(--cad-blue-ink)]">
            {call.toolName}
          </span>
          <span className="break-all text-[var(--cad-ink)]">{call.subject}</span>
        </li>
      ))}
    </ol>
  )
}

function SpansAndTokens({
  spans,
  totalTokens,
}: Readonly<Pick<RunSpansAndTokens, 'spans' | 'totalTokens'>>): ReactElement {
  return (
    <ol aria-label="Time and tokens of the agents" className="list-none p-0">
      {spans.map((span) => (
        <li key={span.spanId} className={SPAN_ROW_CLASSES}>
          <span className="font-semibold break-words text-[var(--cad-ink)]">{span.name}</span>
          <span className="text-right text-[var(--cad-ink-2)]">
            {formatDuration(span.durationSeconds)}
          </span>
          <span className="text-right text-[var(--cad-ink)]">
            {span.tokensUsed.toLocaleString('en-GB')} tokens
          </span>
        </li>
      ))}
      <li className={`${SPAN_ROW_CLASSES} font-semibold`}>
        <span>Total</span>
        <span />
        <span className="text-right">{totalTokens.toLocaleString('en-GB')} tokens</span>
      </li>
    </ol>
  )
}

function isEmpty(details: Details): boolean {
  switch (details.kind) {
    case 'transcripts':
      return details.value === null || details.value.messages.length === 0
    case 'tools':
      return details.value === null || details.value.calls.length === 0
    case 'spans':
      return details.value === null || details.value.spans.length === 0
  }
}

function DetailsBody({
  kind,
  details,
}: Readonly<{
  readonly kind: DetailsKind
  readonly details: Details | undefined
}>): ReactElement | null {
  if (details?.kind !== kind) {
    return <Caption text="Loading…" />
  }
  if (isEmpty(details)) {
    return <Caption text={EMPTY_CAPTIONS[kind]} />
  }
  switch (details.kind) {
    case 'transcripts':
      return details.value === null ? null : <Transcripts messages={details.value.messages} />
    case 'tools':
      return details.value === null ? null : <ToolCalls calls={details.value.calls} />
    case 'spans':
      return details.value === null ? null : <SpansAndTokens {...details.value} />
  }
}

async function readDetails(
  client: FactoryClient,
  kind: DetailsKind,
  runId: string,
): Promise<Details> {
  switch (kind) {
    case 'transcripts':
      return { kind, value: await client.getRunTranscripts(runId) }
    case 'tools':
      return { kind, value: await client.getRunToolCalls(runId) }
    case 'spans':
      return { kind, value: await client.getRunSpansAndTokens(runId) }
  }
}

/**
 * The model of a run, what its agents said, the tools they used and their tokens.
 * @riviere-role ui-component
 */
export function TechnicalDetails({ run }: Readonly<TechnicalDetailsProps>): ReactElement {
  const { client } = useFactoryRuntime()
  const [kind, setKind] = useState<DetailsKind>('transcripts')
  const [details, setDetails] = useState<Details | undefined>(undefined)
  const [failure, setFailure] = useState<string | undefined>(undefined)

  useEffect(() => {
    const tracker = { cancelled: false }
    void readDetails(client, kind, run.runId)
      .then((read) => {
        if (!tracker.cancelled) {
          setDetails(read)
          setFailure(undefined)
        }
      })
      .catch((error: unknown) => {
        if (!tracker.cancelled) {
          setFailure(error instanceof Error ? error.message : 'The factory gave no reason.')
        }
      })
    return () => {
      tracker.cancelled = true
    }
  }, [client, kind, run])

  return (
    <div>
      {run.settings === undefined ? null : (
        <p className="font-mono text-[11px] text-[var(--cad-ink-2)]">Model: {run.settings.model}</p>
      )}
      <div
        role="tablist"
        aria-label="Technical details"
        className="mt-2 flex flex-wrap gap-x-5 border-b border-[var(--cad-line)]"
      >
        {TABS.map((tab) => (
          <button
            key={tab.kind}
            type="button"
            role="tab"
            aria-selected={tab.kind === kind}
            onClick={() => {
              setFailure(undefined)
              setKind(tab.kind)
            }}
            className={`cursor-pointer border-b-2 px-0.5 pt-1 pb-2 font-mono text-[11px] font-semibold uppercase ${
              tab.kind === kind
                ? 'border-[var(--cad-blue)] text-[var(--cad-blue-ink)]'
                : 'border-transparent text-[var(--cad-ink-2)] hover:text-[var(--cad-ink)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="pt-1">
        {failure === undefined ? (
          <DetailsBody kind={kind} details={details} />
        ) : (
          <ErrorNotice title="The details failed to load" message={failure} />
        )}
      </div>
    </div>
  )
}
