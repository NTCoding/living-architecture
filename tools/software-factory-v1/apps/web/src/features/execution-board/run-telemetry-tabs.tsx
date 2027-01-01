import type {
  ExecutionRunSummary,
  RunSpansAndTokens,
  RunToolCalls,
  RunTranscripts,
} from '@software-factory/execution-telemetry-published-language'
import { useEffect, useState, type ReactElement } from 'react'
import {
  counted,
  ErrorNotice,
  Panel,
  PlainTable,
  SegmentedControl,
  WorkingIndicator,
} from '../../design-system/primitives'
import type { FactoryClient } from '../../runtime/factory-client'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { agentName, toolName } from './agent-names'
import { RunConversation } from './run-conversation'
import { formatDuration } from './timeline-scale'

type TelemetryTabKind = 'agents' | 'tools' | 'conversation'

const TABS: readonly { readonly value: TelemetryTabKind; readonly label: string }[] = [
  { value: 'agents', label: 'Agents' },
  { value: 'conversation', label: 'Conversation' },
  { value: 'tools', label: 'Tools' },
]

const AGENT_COLUMNS = [
  { id: 'agent', label: 'Agent' },
  { id: 'work', label: 'How often' },
  { id: 'time', label: 'Time', numeric: true },
  { id: 'tokens', label: 'Tokens', numeric: true },
]

const TOOL_COLUMNS = [
  { id: 'tool', label: 'Tool' },
  { id: 'calls', label: 'Calls', numeric: true },
  { id: 'time', label: 'Time', numeric: true },
]

type TabContent =
  | { readonly kind: 'agents'; readonly details: RunSpansAndTokens | null }
  | { readonly kind: 'tools'; readonly details: RunToolCalls | null }
  | { readonly kind: 'conversation'; readonly details: RunTranscripts | null }

/** @riviere-role ui-component */
export interface RunTelemetryTabsProps {
  /** A new reading of the run also reads the open tab again, because its agents can still be working. */
  readonly run: ExecutionRunSummary
}

function TabMessage({ text }: Readonly<{ readonly text: string }>): ReactElement {
  return (
    <p className="border-t border-[var(--cad-line)] px-5 py-8 text-center text-body text-[var(--cad-ink-2)]">
      {text}
    </p>
  )
}

function AgentsTable({ work }: Readonly<{ readonly work: RunSpansAndTokens }>): ReactElement {
  return (
    <>
      <PlainTable
        columns={AGENT_COLUMNS}
        rows={work.spans.map((span) => ({
          key: span.spanId,
          cells: {
            agent: agentName(span.name),
            work: span.detail,
            time: formatDuration(span.durationSeconds),
            tokens: span.tokensUsed.toLocaleString('en-GB'),
          },
        }))}
      />
      <p className="border-t border-[var(--cad-line)] px-5 py-3 text-right text-body font-semibold text-[var(--cad-ink)]">
        {counted(work.totalTokens, 'token')} in total
      </p>
    </>
  )
}

function ToolsTable({ toolCalls }: Readonly<{ readonly toolCalls: RunToolCalls }>): ReactElement {
  const tools = [...new Set(toolCalls.calls.map((call) => call.toolName))]
    .map((name) => ({ name, calls: toolCalls.calls.filter((call) => call.toolName === name) }))
    .toSorted((first, second) => second.calls.length - first.calls.length)
  return (
    <PlainTable
      columns={TOOL_COLUMNS}
      rows={tools.map(({ name, calls }) => ({
        key: name,
        cells: {
          tool: toolName(name),
          calls: calls.length.toLocaleString('en-GB'),
          time: formatDuration(calls.reduce((total, call) => total + call.durationMs, 0) / 1000),
        },
      }))}
    />
  )
}

function TabPanelBody({ content }: Readonly<{ readonly content: TabContent }>): ReactElement {
  switch (content.kind) {
    case 'agents':
      return content.details === null || content.details.spans.length === 0 ? (
        <TabMessage text="There is no record of the agents’ work yet." />
      ) : (
        <AgentsTable work={content.details} />
      )
    case 'tools':
      return content.details === null || content.details.calls.length === 0 ? (
        <TabMessage text="There is no record of their tools yet." />
      ) : (
        <ToolsTable toolCalls={content.details} />
      )
    case 'conversation':
      return content.details === null || content.details.messages.length === 0 ? (
        <TabMessage text="There is no record of their conversation yet." />
      ) : (
        <RunConversation messages={content.details.messages} />
      )
  }
}

async function readTab(
  client: FactoryClient,
  kind: TelemetryTabKind,
  runId: string,
): Promise<TabContent> {
  switch (kind) {
    case 'agents':
      return { kind, details: await client.getRunSpansAndTokens(runId) }
    case 'tools':
      return { kind, details: await client.getRunToolCalls(runId) }
    case 'conversation':
      return { kind, details: await client.getRunTranscripts(runId) }
  }
}

/** @riviere-role ui-component */
export function RunTelemetryTabs({ run }: Readonly<RunTelemetryTabsProps>): ReactElement {
  const { client } = useFactoryRuntime()
  const [activeTab, setActiveTab] = useState<TelemetryTabKind>('agents')
  const [content, setContent] = useState<TabContent | undefined>(undefined)
  const [loadError, setLoadError] = useState<string | undefined>(undefined)

  useEffect(() => {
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
          setLoadError(error instanceof Error ? error.message : 'The factory gave no reason.')
        }
      })
    return () => {
      tracker.cancelled = true
    }
  }, [activeTab, client, run])

  return (
    <Panel padding="none">
      <section aria-label="What the agents did">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 className="font-head text-heading font-bold text-[var(--cad-ink)]">
            What the agents did
          </h2>
          <SegmentedControl
            ariaLabel="What to show"
            options={TABS}
            value={activeTab}
            onValueChange={(tab) => {
              setLoadError(undefined)
              setActiveTab(tab)
            }}
          />
        </div>
        {loadError === undefined ? null : (
          <div className="px-5 pb-5">
            <ErrorNotice title="This did not load" message={loadError} />
          </div>
        )}
        {loadError === undefined && content?.kind !== activeTab ? (
          <div className="flex justify-center border-t border-[var(--cad-line)] px-5 py-8">
            <WorkingIndicator label="Loading" />
          </div>
        ) : null}
        {loadError === undefined && content?.kind === activeTab ? (
          <TabPanelBody content={content} />
        ) : null}
      </section>
    </Panel>
  )
}
