import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import { Fragment, useEffect, useState, type ReactElement } from 'react'
import { ErrorNotice } from '../../design-system/primitives'
import type { FactoryClient } from '../../runtime/factory-client'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { formatDuration } from './timeline-scale'

type TelemetryTabKind = 'spans' | 'tools' | 'transcripts'

const TELEMETRY_TABS: readonly { readonly kind: TelemetryTabKind; readonly label: string }[] = [
  { kind: 'spans', label: 'Spans & Tokens' },
  { kind: 'tools', label: 'Tool Calls' },
  { kind: 'transcripts', label: 'Agent Transcripts' },
]

const EMPTY_CAPTIONS: Readonly<Record<TelemetryTabKind, string>> = {
  spans: 'No spans recorded for this run.',
  tools: 'No tool calls recorded for this run.',
  transcripts: 'No transcripts available for this run.',
}

const LOADING_CAPTIONS: Readonly<Record<TelemetryTabKind, string>> = {
  spans: 'Loading spans and tokens…',
  tools: 'Loading tool calls…',
  transcripts: 'Loading agent transcripts…',
}

type TabContent =
  | { readonly kind: 'spans'; readonly details: RunSpansAndTokens | null }
  | { readonly kind: 'tools'; readonly details: RunToolCalls | null }
  | { readonly kind: 'transcripts'; readonly details: RunTranscripts | null }

const MONO_HINT = 'font-mono text-[11px] text-[var(--cad-ink-2)]'

/** @riviere-role ui-component */
export interface RunTelemetryTabsProps {
  /** A new reading of the run also reads the open tab again, because its agents can still be working. */
  readonly run: ExecutionRunSummary
}

function TabHint({ text }: Readonly<{ readonly text: string }>): ReactElement {
  return <div className={MONO_HINT}>{text}</div>
}

function SpansTabPanel({
  spans,
}: Readonly<{ readonly spans: RunSpansAndTokens | null }>): ReactElement {
  if (spans === null) {
    return <TabHint text={EMPTY_CAPTIONS.spans} />
  }
  return (
    <div className="space-y-2.5">
      <div className="font-mono text-[11px] font-semibold text-[var(--cad-ink)]">
        Total Tokens: {spans.totalTokens.toLocaleString()}
      </div>
      <div className="divide-y divide-[var(--cad-line-soft)]">
        {spans.spans.map((span) => (
          <div
            key={span.spanId}
            className="grid grid-cols-3 items-center gap-2 py-2 font-mono text-[11px]"
          >
            <span className="font-semibold break-words text-[var(--cad-ink)]">{span.name}</span>
            <span className="text-[var(--cad-ink-2)]">{span.detail}</span>
            <span className="text-right text-[var(--cad-blue-ink)]">
              {formatDuration(span.durationSeconds)} · {span.tokensUsed.toLocaleString()} tok
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function ToolCallsTabPanel({
  toolCalls,
}: Readonly<{ readonly toolCalls: RunToolCalls | null }>): ReactElement {
  if (toolCalls === null) {
    return <TabHint text={EMPTY_CAPTIONS.tools} />
  }
  return (
    <div className="space-y-2">
      <div className="font-mono text-[11px] font-semibold text-[var(--cad-ink)]">
        Total Calls: {String(toolCalls.totalCalls)}
      </div>
      <div className="divide-y divide-[var(--cad-line-soft)]">
        {toolCalls.calls.map((call) => (
          <div
            key={call.index}
            className="flex flex-wrap items-center justify-between gap-2 py-1.5 font-mono text-[11px]"
          >
            <span className="font-semibold text-[var(--cad-blue-ink)]">{call.toolName}</span>
            <span className="text-[var(--cad-ink-2)]">{String(call.durationMs)}ms</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function TranscriptsTabPanel({
  transcripts,
}: Readonly<{ readonly transcripts: RunTranscripts | null }>): ReactElement {
  if (transcripts === null || transcripts.messages.length === 0) {
    return <TabHint text={EMPTY_CAPTIONS.transcripts} />
  }
  return (
    <div className="space-y-3">
      {transcripts.messages.map((message, index) => (
        <div
          key={`${message.agentId}-${String(index)}`}
          className="rounded-cad border border-[var(--cad-line-soft)] bg-[var(--cad-paper)] p-3"
        >
          <div className="flex items-center justify-between font-mono text-[10.5px]">
            <span className="font-semibold text-[var(--cad-blue-ink)] uppercase">
              {message.agentId} · {message.role}
            </span>
            <span className="text-[var(--cad-ink-2)]">{message.createdAt}</span>
          </div>
          <p className="mt-1.5 text-[12.5px] leading-relaxed whitespace-pre-wrap text-[var(--cad-ink)]">
            {message.content}
          </p>
        </div>
      ))}
    </div>
  )
}

function TelemetryPanelBody({
  kind,
  content,
}: Readonly<{
  readonly kind: TelemetryTabKind
  readonly content: TabContent | undefined
}>): ReactElement {
  if (content?.kind !== kind) {
    return <TabHint text={LOADING_CAPTIONS[kind]} />
  }
  switch (content.kind) {
    case 'spans':
      return <SpansTabPanel spans={content.details} />
    case 'tools':
      return <ToolCallsTabPanel toolCalls={content.details} />
    case 'transcripts':
      return <TranscriptsTabPanel transcripts={content.details} />
  }
}

async function readTab(
  client: FactoryClient,
  kind: TelemetryTabKind,
  runId: string,
): Promise<TabContent> {
  switch (kind) {
    case 'spans':
      return { kind, details: await client.getRunSpansAndTokens(runId) }
    case 'tools':
      return { kind, details: await client.getRunToolCalls(runId) }
    case 'transcripts':
      return { kind, details: await client.getRunTranscripts(runId) }
  }
}

/** @riviere-role ui-component */
export function RunTelemetryTabs({ run }: Readonly<RunTelemetryTabsProps>): ReactElement {
  const { client } = useFactoryRuntime()
  const [activeTab, setActiveTab] = useState<TelemetryTabKind | undefined>(undefined)
  const [content, setContent] = useState<TabContent | undefined>(undefined)
  const [loadError, setLoadError] = useState<string | undefined>(undefined)

  useEffect(() => {
    if (activeTab === undefined) {
      return undefined
    }
    const tracker = { cancelled: false }
    void readTab(client, activeTab, run.runId)
      .then((nextContent) => {
        if (!tracker.cancelled) {
          setContent(nextContent)
          setLoadError(undefined)
        }
      })
      .catch((error: unknown) => {
        if (!tracker.cancelled) {
          setLoadError(error instanceof Error ? error.message : 'Unable to load telemetry details.')
        }
      })
    return () => {
      tracker.cancelled = true
    }
  }, [activeTab, client, run])

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label="Run telemetry sections"
        className="flex gap-5 border-b border-[var(--cad-line)]"
      >
        {TELEMETRY_TABS.map((tab) => {
          const isSelected = activeTab === tab.kind
          const activeClasses = isSelected
            ? 'border-[var(--cad-blue)] text-[var(--cad-blue-ink)]'
            : 'border-transparent text-[var(--cad-ink-2)] hover:text-[var(--cad-ink)]'
          return (
            <button
              key={tab.kind}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setLoadError(undefined)
                setActiveTab(tab.kind)
              }}
              className={`cursor-pointer border-b-2 px-0.5 pt-1 pb-2 font-mono text-[11px] font-semibold uppercase ${activeClasses}`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {loadError === undefined ? (
        <Fragment />
      ) : (
        <ErrorNotice title="Telemetry tab failed to load" message={loadError} />
      )}

      {activeTab === undefined ? (
        <p className="font-mono text-[11px] text-[var(--cad-ink)]">
          Select a tab above to inspect spans, tool calls, or full agent transcripts.
        </p>
      ) : (
        <div role="tabpanel" className="rounded-cad border border-[var(--cad-line)] bg-white p-4">
          <TelemetryPanelBody kind={activeTab} content={content} />
        </div>
      )}
    </div>
  )
}
