import type {
  AttentionItem,
  AttentionItemKind,
  InboxSnapshot,
} from '@software-factory/inbox-published-language'
import { ATTENTION_ITEM_KINDS } from '@software-factory/inbox-published-language'
import {
  CircleX,
  FileCheck,
  GitPullRequest,
  MessageSquare,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { useCallback, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, EmptyState, ErrorNotice, GlassPanel } from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useFactoryReading } from '../../runtime/use-factory-reading'

const LABEL_BY_KIND: Readonly<Record<AttentionItemKind, string>> = {
  'execution-suspended': 'QUESTIONS',
  'execution-failed': 'FAILED',
  'prd-agent-reply': 'REPLIES',
  'stage-approval-ready': 'APPROVALS',
  'change-request-ready-for-review': 'PULL REQUESTS',
}

const ICON_BY_KIND: Readonly<
  Record<AttentionItemKind, { readonly Icon: LucideIcon; readonly colour: string }>
> = {
  'execution-suspended': { Icon: TriangleAlert, colour: 'text-[var(--cad-crimson-ink)]' },
  'execution-failed': { Icon: CircleX, colour: 'text-[var(--cad-crimson-ink)]' },
  'prd-agent-reply': { Icon: MessageSquare, colour: 'text-[var(--cad-blue-ink)]' },
  'stage-approval-ready': { Icon: FileCheck, colour: 'text-[var(--cad-amber-ink)]' },
  'change-request-ready-for-review': {
    Icon: GitPullRequest,
    colour: 'text-[var(--cad-teal-ink)]',
  },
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

function InboxItem({
  item,
  onSelect,
}: Readonly<{ readonly item: AttentionItem; readonly onSelect: () => void }>): ReactElement {
  const { Icon, colour } = ICON_BY_KIND[item.kind]
  return (
    <button
      type="button"
      onClick={onSelect}
      className="cad-card cad-card-interactive flex w-full items-start gap-3 px-4 py-3 text-left"
    >
      <Icon size={18} aria-hidden="true" className={`mt-px shrink-0 ${colour}`} />
      <span>
        <span className="block font-head text-[14px] leading-5 font-bold text-[var(--cad-ink)]">
          {item.title}
        </span>
        <span className="mt-0.5 block text-[12.5px] text-[var(--cad-ink-2)]">{item.subtitle}</span>
      </span>
    </button>
  )
}

function renderInboxContent(
  inbox: InboxSnapshot | undefined,
  errorMessage: string | undefined,
  visibleItems: readonly AttentionItem[],
  activeFilterLabel: string | undefined,
  onRetry: () => void,
  onSelect: (item: AttentionItem) => void,
): ReactElement {
  if (errorMessage !== undefined && inbox === undefined) {
    return (
      <ErrorNotice
        title="The inbox failed to load"
        message={errorMessage}
        action={
          <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
            Retry
          </Button>
        }
      />
    )
  }
  if (inbox === undefined) {
    return (
      <GlassPanel elevated padding="md">
        <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">LOADING THE INBOX…</span>
      </GlassPanel>
    )
  }
  if (inbox.items.length === 0) {
    return (
      <EmptyState
        title="Inbox is clear"
        description="No waiting or failed runs, unread agent replies, or pending approvals require action."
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
        <InboxItem
          key={item.id}
          item={item}
          onSelect={() => {
            onSelect(item)
          }}
        />
      ))}
    </div>
  )
}

/** @riviere-role ui-page */
export function InboxPage(): ReactElement {
  const { client } = useFactoryRuntime()
  const navigate = useNavigate()
  const [kindFilter, setKindFilter] = useState<InboxKindFilter>(ALL_KINDS_FILTER)

  const read = useCallback(() => client.getInbox(), [client])
  const { value: inbox, errorMessage, retry } = useFactoryReading(read, 'Unable to load the inbox.')

  const kindCounts = countByKind(inbox?.items ?? [])
  const kindOptions = ATTENTION_ITEM_KINDS.filter((kind) => kindCounts.has(kind)).map((kind) => ({
    kind,
    label: LABEL_BY_KIND[kind],
    count: kindCounts.get(kind) ?? 0,
  }))
  const visibleItems =
    inbox === undefined
      ? []
      : inbox.items.filter((item) => kindFilter === ALL_KINDS_FILTER || item.kind === kindFilter)
  const activeFilterLabel = kindFilter === ALL_KINDS_FILTER ? undefined : LABEL_BY_KIND[kindFilter]

  return (
    <section aria-label="Inbox">
      <div className="mb-3.5">
        <GlassPanel padding="sm">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <h1 className="font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
                Inbox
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

      {renderInboxContent(inbox, errorMessage, visibleItems, activeFilterLabel, retry, (item) => {
        void navigate(buildDeepLinkUrl(item))
      })}
    </section>
  )
}
