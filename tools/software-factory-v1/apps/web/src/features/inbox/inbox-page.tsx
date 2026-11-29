import type {
  AttentionItem,
  AttentionItemKind,
  InboxSnapshot,
} from '@software-factory/inbox-published-language'
import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import { CadCard, EmptyState, GlassPanel } from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { useFactoryRuntime } from '../../runtime/factory-context'

const BADGE_LABEL_BY_KIND: Readonly<Record<AttentionItemKind, string>> = {
  'execution-suspended': 'SUSPENDED BLOCKER',
  'execution-anomaly': '30m ANOMALY',
  'prd-agent-reply': 'AGENT REPLY / EDIT',
  'stage-approval-ready': 'READY FOR SIGN-OFF',
  'change-request-ready-for-review': 'READY FOR HUMAN REVIEW',
}

const TONE_BY_KIND: Readonly<Record<AttentionItemKind, SignalTone>> = {
  'execution-suspended': 'crimson',
  'execution-anomaly': 'crimson',
  'prd-agent-reply': 'cobalt',
  'stage-approval-ready': 'amber',
  'change-request-ready-for-review': 'teal',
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
  onSelect: (item: AttentionItem) => void,
): ReactElement {
  if (inbox === null) {
    return (
      <GlassPanel elevated padding="md">
        <span className="font-[var(--cad-font-mono)] text-[11px] text-[var(--cad-ink-2)]">
          Loading director inbox…
        </span>
      </GlassPanel>
    )
  }
  if (inbox.items.length === 0) {
    return (
      <EmptyState
        title="Inbox is clear"
        description="No suspended runs, anomalies, unread agent replies, or pending approvals require action."
      />
    )
  }
  return (
    <div className="space-y-2">
      {inbox.items.map((item) => (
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
  const { client, refreshTick } = useFactoryRuntime()
  const navigate = useNavigate()
  const [inbox, setInbox] = useState<InboxSnapshot | null>(null)

  useEffect(() => {
    const tracker = { cancelled: false }
    void client.getInbox().then((nextInbox) => {
      if (!tracker.cancelled) {
        setInbox(nextInbox)
      }
    })
    return () => {
      tracker.cancelled = true
    }
  }, [client, refreshTick])

  return (
    <section aria-label="Director Inbox">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <span className="rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] px-2 py-0.5 font-[var(--cad-font-mono)] text-[10px] font-semibold text-[var(--cad-navy)]">
            {`INBOX // ${String(inbox?.unreadCount ?? 0)}`}
          </span>
          <h1 className="font-[var(--cad-font-head)] text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
            Items Waiting on You
          </h1>
        </div>
      </div>

      {renderInboxContent(inbox, (item) => {
        void navigate(buildDeepLinkUrl(item))
      })}
    </section>
  )
}
