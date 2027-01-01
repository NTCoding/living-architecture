import type {
  AttentionItem,
  AttentionItemKind,
  InboxSnapshot,
} from '@software-factory/inbox-published-language'
import { ATTENTION_ITEM_KINDS } from '@software-factory/inbox-published-language'
import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Button,
  CadCard,
  EmptyState,
  ErrorNotice,
  GlassPanel,
} from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { useFactoryRuntime } from '../../runtime/factory-context'

const BADGE_LABEL_BY_KIND: Readonly<Record<AttentionItemKind, string>> = {
  'execution-suspended': 'WAITING FOR YOU',
  'execution-failed': 'FAILED RUN',
  'execution-anomaly': '30m ANOMALY',
  'prd-agent-reply': 'AGENT REPLY / EDIT',
  'stage-approval-ready': 'READY FOR SIGN-OFF',
  'change-request-ready-for-review': 'READY FOR HUMAN REVIEW',
}

const TONE_BY_KIND: Readonly<Record<AttentionItemKind, SignalTone>> = {
  'execution-suspended': 'amber',
  'execution-failed': 'crimson',
  'execution-anomaly': 'crimson',
  'prd-agent-reply': 'cobalt',
  'stage-approval-ready': 'amber',
  'change-request-ready-for-review': 'teal',
}

const ALL_KINDS_FILTER = 'all'

type InboxKindFilter = AttentionItemKind | typeof ALL_KINDS_FILTER

function resolveKindFilter(rawValue: string): InboxKindFilter {
  const matched = ATTENTION_ITEM_KINDS.find((kind) => kind === rawValue)
  return matched ?? ALL_KINDS_FILTER
}

function countByKind(items: readonly AttentionItem[]): ReadonlyMap<AttentionItemKind, number> {
  const counts = new Map<AttentionItemKind, number>()
  for (const item of items) {
    counts.set(item.kind, (counts.get(item.kind) ?? 0) + 1)
  }
  return counts
}

function buildDeepLinkUrl(item: AttentionItem): string {
  const { deepLink } = item
  if (deepLink.screen === 'planning-workspace') {
    const slug = deepLink.epicSlug ?? item.epicSlug
    const docParam = deepLink.docType === undefined ? '' : `doc=${deepLink.docType}`
    const threadParam = deepLink.threadId === undefined ? '' : `thread=${deepLink.threadId}`
    const query = [docParam, threadParam].filter((part) => part.length > 0).join('&')
    return query.length === 0 ? `/epics/${slug}` : `/epics/${slug}?${query}`
  }
  if (deepLink.screen === 'execution') {
    return deepLink.issueNumber === undefined
      ? '/in-progress'
      : `/in-progress?issue=${String(deepLink.issueNumber)}`
  }
  return '/planning'
}

function renderInboxContent(
  inbox: InboxSnapshot | null,
  errorMessage: string | undefined,
  visibleItems: readonly AttentionItem[],
  activeFilterLabel: string | undefined,
  onRetry: () => void,
  onSelect: (item: AttentionItem) => void,
): ReactElement {
  if (errorMessage !== undefined && inbox === null) {
    return (
      <ErrorNotice
        title="Director inbox failed to load"
        message={errorMessage}
        action={
          <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        }
      />
    )
  }
  if (inbox === null) {
    return (
      <GlassPanel elevated padding="md">
        <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">
          Loading director inbox…
        </span>
      </GlassPanel>
    )
  }
  if (inbox.items.length === 0) {
    return (
      <EmptyState
        title="Inbox is clear"
        description="No waiting or failed runs, anomalies, unread agent replies, or pending approvals require action."
      />
    )
  }
  if (visibleItems.length === 0) {
    return (
      <EmptyState
        title="Nothing of this type"
        description={`No item of type ${activeFilterLabel ?? 'this'} is waiting. Choose All to see the ${String(inbox.items.length)} items that are.`}
      />
    )
  }
  return (
    <div className="space-y-2">
      {visibleItems.map((item) => (
        <CadCard
          key={item.id}
          code={`${item.epicSlug ?? 'no epic'} · URGENCY P${String(item.urgencyRank)}`}
          statusLabel={BADGE_LABEL_BY_KIND[item.kind]}
          statusTone={TONE_BY_KIND[item.kind]}
          title={item.title}
          summary={item.subtitle}
          footerLeft={item.unread ? 'UNREAD' : 'REVIEW QUEUE'}
          footerRight={item.timestamp.slice(0, 16)}
          onClick={() => {
            onSelect(item)
          }}
        />
      ))}
    </div>
  )
}

/** @riviere-role ui-page */
export function InboxPage(): ReactElement {
  const { client, refreshTick, reportFailedRead, markServerOnline } = useFactoryRuntime()
  const navigate = useNavigate()
  const [inbox, setInbox] = useState<InboxSnapshot | null>(null)
  const [kindFilter, setKindFilter] = useState<InboxKindFilter>(ALL_KINDS_FILTER)
  const [errorMessage, setErrorMessage] = useState<string | undefined>(undefined)
  const [reloadTick, setReloadTick] = useState(0)

  useEffect(() => {
    const tracker = { cancelled: false }
    void client
      .getInbox()
      .then((nextInbox) => {
        if (!tracker.cancelled) {
          setInbox(nextInbox)
          setErrorMessage(undefined)
          markServerOnline()
        }
      })
      .catch((error: unknown) => {
        if (!tracker.cancelled) {
          setErrorMessage(error instanceof Error ? error.message : 'Unable to load director inbox.')
          reportFailedRead(error)
        }
      })
    return () => {
      tracker.cancelled = true
    }
  }, [client, reportFailedRead, markServerOnline, refreshTick, reloadTick])

  const kindCounts = countByKind(inbox?.items ?? [])
  const kindOptions = ATTENTION_ITEM_KINDS.filter((kind) => kindCounts.has(kind)).map((kind) => ({
    kind,
    label: BADGE_LABEL_BY_KIND[kind],
    count: kindCounts.get(kind) ?? 0,
  }))
  const visibleItems =
    inbox === null
      ? []
      : inbox.items.filter((item) => kindFilter === ALL_KINDS_FILTER || item.kind === kindFilter)
  const activeFilterLabel =
    kindFilter === ALL_KINDS_FILTER ? undefined : BADGE_LABEL_BY_KIND[kindFilter]

  return (
    <section aria-label="Director Inbox">
      <div className="mb-3.5">
        <GlassPanel padding="sm">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
                Items Waiting on You
              </h1>
            </div>

            <label className="flex items-center gap-2 font-mono text-[10.5px] text-[var(--cad-ink-2)] uppercase">
              Type
              <select
                aria-label="Filter by type"
                value={kindFilter}
                onChange={(event) => {
                  setKindFilter(resolveKindFilter(event.target.value))
                }}
                className="h-[28px] cursor-pointer rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 font-mono text-[11px] text-[var(--cad-ink-2)] normal-case outline-none focus:border-[var(--cad-blue)]"
              >
                <option value={ALL_KINDS_FILTER}>All ({String(inbox?.items.length ?? 0)})</option>
                {kindOptions.map((option) => (
                  <option key={option.kind} value={option.kind}>
                    {option.label} ({String(option.count)})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </GlassPanel>
      </div>

      {inbox?.issueTrackerUnavailableReason === undefined ? null : (
        <div className="mb-3">
          <ErrorNotice
            severity="warning"
            title="GitHub gives no answer"
            message={`Pull requests that are ready for your review are missing. ${inbox.issueTrackerUnavailableReason}`}
          />
        </div>
      )}

      {renderInboxContent(
        inbox,
        errorMessage,
        visibleItems,
        activeFilterLabel,
        () => {
          setErrorMessage(undefined)
          setReloadTick((previous) => previous + 1)
        },
        (item) => {
          void navigate(buildDeepLinkUrl(item))
        },
      )}
    </section>
  )
}
