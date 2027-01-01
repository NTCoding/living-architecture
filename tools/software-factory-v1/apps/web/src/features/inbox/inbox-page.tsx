import type {
  AttentionItem,
  AttentionItemKind,
  InboxSnapshot,
} from '@software-factory/inbox-published-language'
import { PLANNING_REQUEST_NAMES } from '@software-factory/planning-published-language'
import { ChevronRight } from 'lucide-react'
import { useCallback, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  counted,
  DateText,
  EmptyState,
  InlineCode,
  LoadingState,
  Page,
  RetryNotice,
  SelectInput,
  StatusSignal,
} from '../../design-system/primitives'
import type { SignalTone } from '../../design-system/tokens/living-cad-tokens'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { useFactoryReading } from '../../runtime/use-factory-reading'

const KINDS: Readonly<
  Record<AttentionItemKind, { readonly label: string; readonly tone: SignalTone }>
> = {
  'execution-suspended': { label: 'Waiting for you', tone: 'amber' },
  'execution-failed': { label: 'Failed', tone: 'crimson' },
  'stage-questions-ready': { label: PLANNING_REQUEST_NAMES.questions, tone: 'amber' },
  'stage-approval-ready': { label: PLANNING_REQUEST_NAMES.review, tone: 'amber' },
  'change-request-ready-for-review': { label: 'Ready for your review', tone: 'amber' },
  'prd-agent-reply': { label: 'From the agent', tone: 'cobalt' },
  'execution-anomaly': { label: 'Slow step', tone: 'neutral' },
}

/** A document and a pull request can both be ready for a review, so the filter goes by label. */
const LABELS = [...new Set(Object.values(KINDS).map((kind) => kind.label))]
const EVERYTHING = ''

function labelOf(item: AttentionItem): string {
  return KINDS[item.kind].label
}

function addressOf({ deepLink, epicSlug }: AttentionItem): string {
  switch (deepLink.screen) {
    case 'planning-workspace': {
      const query = new URLSearchParams({
        ...(deepLink.docType === undefined ? {} : { doc: deepLink.docType }),
        ...(deepLink.threadId === undefined ? {} : { thread: deepLink.threadId }),
      }).toString()
      const address = `/epics/${String(deepLink.epicSlug ?? epicSlug)}`
      return query === '' ? address : `${address}?${query}`
    }
    case 'execution':
      return deepLink.issueNumber === undefined
        ? '/in-progress'
        : `/in-progress?issue=${String(deepLink.issueNumber)}`
    case 'planning-board':
      return '/planning'
  }
}

function InboxRow({
  item,
  onOpen,
}: Readonly<{ readonly item: AttentionItem; readonly onOpen: () => void }>): ReactElement {
  return (
    <li className="border-b border-[var(--cad-line-soft)] last:border-b-0">
      <button
        type="button"
        onClick={onOpen}
        className="grid w-full cursor-pointer grid-cols-[170px_minmax(0,1fr)_auto_auto] items-start gap-x-5 px-5 py-4 text-left hover:bg-[var(--cad-paper)]"
      >
        <span>
          <StatusSignal label={KINDS[item.kind].label} tone={KINDS[item.kind].tone} />
        </span>
        <span className="min-w-0">
          <span className="block text-subheading font-semibold text-[var(--cad-ink)]">
            <InlineCode text={item.title} />
          </span>
          <span className="mt-0.5 line-clamp-2 text-body text-[var(--cad-ink-2)]">
            {item.subtitle}
          </span>
          {item.epicTitle === undefined ? null : (
            <span className="mt-1.5 block text-small text-[var(--cad-ink-2)]">
              Epic: {item.epicTitle}
            </span>
          )}
        </span>
        <span className="pt-0.5 text-small text-[var(--cad-ink-2)]">
          <DateText iso={item.timestamp} />
        </span>
        <ChevronRight
          size={16}
          aria-hidden="true"
          className="mt-1 shrink-0 text-[var(--cad-ink-3)]"
        />
      </button>
    </li>
  )
}

function InboxItems({
  inbox,
  labelFilter,
  onOpen,
}: Readonly<{
  readonly inbox: InboxSnapshot
  readonly labelFilter: string
  readonly onOpen: (item: AttentionItem) => void
}>): ReactElement {
  if (inbox.items.length === 0) {
    return (
      <EmptyState
        title="Nothing waits for you"
        description="Questions, documents to approve and finished pull requests come here."
      />
    )
  }
  const shownItems = inbox.items.filter(
    (item) => labelFilter === EVERYTHING || labelOf(item) === labelFilter,
  )
  if (shownItems.length === 0) {
    return (
      <EmptyState
        title="Nothing of this kind"
        description={`Choose “Everything” to see the ${counted(inbox.items.length, 'other item')}.`}
      />
    )
  }
  return (
    <ul
      aria-label="Items that wait for you"
      className="cad-panel m-0 list-none overflow-hidden p-0"
    >
      {shownItems.map((item) => (
        <InboxRow
          key={item.id}
          item={item}
          onOpen={() => {
            onOpen(item)
          }}
        />
      ))}
    </ul>
  )
}

function KindFilterSelect({
  items,
  value,
  onChange,
}: Readonly<{
  readonly items: readonly AttentionItem[]
  readonly value: string
  readonly onChange: (value: string) => void
}>): ReactElement {
  const choices = LABELS.map((label) => ({
    label,
    count: items.filter((item) => labelOf(item) === label).length,
  })).filter(({ label, count }) => count > 0 || label === value)
  return (
    <SelectInput
      aria-label="Kind of item"
      value={value}
      onChange={(event) => {
        onChange(event.target.value)
      }}
    >
      <option value={EVERYTHING}>Everything ({items.length})</option>
      {choices.map(({ label, count }) => (
        <option key={label} value={label}>
          {label} ({count})
        </option>
      ))}
    </SelectInput>
  )
}

/** @riviere-role ui-page */
export function InboxPage(): ReactElement {
  const { client } = useFactoryRuntime()
  const navigate = useNavigate()
  const [labelFilter, setLabelFilter] = useState(EVERYTHING)
  const read = useCallback(() => client.getInbox(), [client])
  const { value: inbox, errorMessage, retry } = useFactoryReading(read, 'The inbox did not load.')

  return (
    <Page
      title="Inbox"
      description="Everything that waits for you, with the most urgent first."
      actions={
        <KindFilterSelect
          items={inbox?.items ?? []}
          value={labelFilter}
          onChange={setLabelFilter}
        />
      }
    >
      {inbox?.issueTrackerUnavailableReason === undefined ? null : (
        <RetryNotice
          severity="warning"
          title="The factory can’t read GitHub"
          message={`${inbox.issueTrackerUnavailableReason} Until then, a pull request that is ready for your review can be missing.`}
          onRetry={retry}
        />
      )}
      {errorMessage !== undefined && inbox === undefined ? (
        <RetryNotice title="The inbox did not load" message={errorMessage} onRetry={retry} />
      ) : null}
      {errorMessage === undefined && inbox === undefined ? (
        <LoadingState label="Loading the inbox" />
      ) : null}
      {inbox === undefined ? null : (
        <InboxItems
          inbox={inbox}
          labelFilter={labelFilter}
          onOpen={(item) => {
            void navigate(addressOf(item))
          }}
        />
      )}
    </Page>
  )
}
