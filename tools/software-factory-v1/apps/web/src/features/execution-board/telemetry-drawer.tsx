import type {
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import { Fragment, useState, type ReactElement } from 'react'
import { Button } from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { formatDuration } from './timeline-scale'

type DrawerKind = 'spans' | 'tools' | 'transcripts'

const DRAWER_BUTTONS: readonly { readonly kind: DrawerKind; readonly label: string }[] = [
  { kind: 'spans', label: 'Inspect Spans & Tokens' },
  { kind: 'tools', label: 'Load Tool Calls' },
  { kind: 'transcripts', label: 'Load Agent Transcripts' },
]

const DRAWER_CAPTIONS: Readonly<Record<DrawerKind, string>> = {
  spans: 'No spans recorded for this run.',
  tools: 'No tool calls recorded for this run.',
  transcripts: 'No transcripts available for this run.',
}

const MONO_HINT = 'font-[var(--cad-font-mono)] text-[10.5px] text-[var(--cad-ink-3)]'

/** @riviere-role ui-component */
export interface RunTelemetryDrawersProps {
  readonly runId: string
}

function DrawerHint({ text }: Readonly<{ readonly text: string }>): ReactElement {
  return <div className={MONO_HINT}>{text}</div>
}

function SpansDrawer({
  spans,
}: Readonly<{ readonly spans: RunSpansAndTokens | null | undefined }>): ReactElement {
  if (spans === undefined) {
    return <DrawerHint text="Loading spans and tokens…" />
  }
  if (spans === null) {
    return <DrawerHint text={DRAWER_CAPTIONS.spans} />
  }
  return (
    <div className="space-y-2">
      <div className="font-[var(--cad-font-mono)] text-[10.5px] font-semibold text-[var(--cad-ink)]">
        Total Tokens: {spans.totalTokens.toLocaleString()}
      </div>
      {spans.spans.map((span) => (
        <div
          key={span.spanId}
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cad-line-soft)] pb-1 font-[var(--cad-font-mono)] text-[10.5px] last:border-b-0"
        >
          <span className="font-semibold text-[var(--cad-ink)]">{span.name}</span>
          <span className="text-[var(--cad-ink-2)]">{span.detail}</span>
          <span className="text-[var(--cad-blue)]">
            {formatDuration(span.durationSeconds)} · {span.tokensUsed.toLocaleString()} tok
          </span>
        </div>
      ))}
    </div>
  )
}

function ToolCallsDrawer({
  toolCalls,
}: Readonly<{ readonly toolCalls: RunToolCalls | null | undefined }>): ReactElement {
  if (toolCalls === undefined) {
    return <DrawerHint text="Loading tool calls…" />
  }
  if (toolCalls === null) {
    return <DrawerHint text={DRAWER_CAPTIONS.tools} />
  }
  return (
    <div className="space-y-1.5">
      <div className="font-[var(--cad-font-mono)] text-[10.5px] font-semibold text-[var(--cad-ink)]">
        Total Calls: {String(toolCalls.totalCalls)}
      </div>
      {toolCalls.calls.map((call) => (
        <div
          key={call.index}
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cad-line-soft)] pb-1 font-[var(--cad-font-mono)] text-[10.5px] last:border-b-0"
        >
          <span className="font-semibold text-[var(--cad-blue)]">{call.toolName}</span>
          <span className="text-[var(--cad-ink)]">{call.target}</span>
          <span className="text-[var(--cad-ink-2)]">
            {call.outcome} · {String(call.durationMs)}ms
          </span>
        </div>
      ))}
    </div>
  )
}

function TranscriptsDrawer({
  transcripts,
}: Readonly<{ readonly transcripts: RunTranscripts | null | undefined }>): ReactElement {
  if (transcripts === undefined) {
    return <DrawerHint text="Loading agent transcripts…" />
  }
  if (transcripts === null || transcripts.messages.length === 0) {
    return <DrawerHint text={DRAWER_CAPTIONS.transcripts} />
  }
  return (
    <div className="space-y-2">
      {transcripts.messages.map((message, index) => (
        <div
          key={`${message.agentId}-${String(index)}`}
          className="rounded-cad border border-[var(--cad-line-soft)] bg-[var(--cad-paper)] p-2"
        >
          <div className="flex items-center justify-between font-[var(--cad-font-mono)] text-[9.5px]">
            <span className="font-semibold text-[var(--cad-blue)] uppercase">
              {message.agentId} · {message.role}
            </span>
            <span className="text-[var(--cad-ink-3)]">{message.createdAt}</span>
          </div>
          <p className="mt-1 text-[11.5px] whitespace-pre-wrap text-[var(--cad-ink)]">
            {message.content}
          </p>
        </div>
      ))}
    </div>
  )
}

function DrawerBody({
  kind,
  spans,
  toolCalls,
  transcripts,
}: Readonly<{
  readonly kind: DrawerKind
  readonly spans: RunSpansAndTokens | null | undefined
  readonly toolCalls: RunToolCalls | null | undefined
  readonly transcripts: RunTranscripts | null | undefined
}>): ReactElement {
  if (kind === 'spans') {
    return <SpansDrawer spans={spans} />
  }
  if (kind === 'tools') {
    return <ToolCallsDrawer toolCalls={toolCalls} />
  }
  return <TranscriptsDrawer transcripts={transcripts} />
}

/** @riviere-role ui-component */
export function RunTelemetryDrawers({ runId }: Readonly<RunTelemetryDrawersProps>): ReactElement {
  const { client } = useFactoryRuntime()
  const [openKind, setOpenKind] = useState<DrawerKind | undefined>(undefined)
  const [spans, setSpans] = useState<RunSpansAndTokens | null | undefined>(undefined)
  const [toolCalls, setToolCalls] = useState<RunToolCalls | null | undefined>(undefined)
  const [transcripts, setTranscripts] = useState<RunTranscripts | null | undefined>(undefined)

  async function loadKind(kind: DrawerKind): Promise<void> {
    if (kind === 'spans' && spans === undefined) {
      setSpans(await client.getRunSpansAndTokens(runId))
      return
    }
    if (kind === 'tools' && toolCalls === undefined) {
      setToolCalls(await client.getRunToolCalls(runId))
      return
    }
    if (kind === 'transcripts' && transcripts === undefined) {
      setTranscripts(await client.getRunTranscripts(runId))
    }
  }

  function toggleDrawer(kind: DrawerKind): void {
    if (openKind === kind) {
      setOpenKind(undefined)
      return
    }
    setOpenKind(kind)
    void loadKind(kind)
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-[var(--cad-line)] pt-2.5">
        {DRAWER_BUTTONS.map((drawer) => (
          <Button
            key={drawer.kind}
            type="button"
            size="sm"
            variant={openKind === drawer.kind ? 'primary' : 'secondary'}
            onClick={() => {
              toggleDrawer(drawer.kind)
            }}
          >
            {drawer.label}
          </Button>
        ))}
      </div>

      {openKind === undefined ? (
        <Fragment />
      ) : (
        <div className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] p-3">
          <DrawerBody kind={openKind} spans={spans} toolCalls={toolCalls} transcripts={transcripts} />
        </div>
      )}
    </div>
  )
}
