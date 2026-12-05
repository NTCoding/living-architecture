import type {
  CommentMessageSnapshot,
  CommentThreadSnapshot,
  PlanningDocumentType,
  TextPassageAnchor,
} from '@software-factory/planning-published-language'
import { render } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { vi, type Mock } from 'vitest'
import { CommentThreadsMargin, type CommentThreadsMarginProps } from '../comment-threads-margin'

export const PASSAGE: TextPassageAnchor = {
  quote: 'refractive frosted glass panels',
  prefix: 'paired with ',
  suffix: '.',
  headingPath: 'PRD: Software Factory UX',
}

export const DISCUSSION_THREAD_COUNT = 25
export const RESOLVED_THREAD_STEP = 3
export const OPEN_THREADS_IN_DISCUSSION = 16
export const RESOLVED_THREADS_IN_DISCUSSION = 9
export const FOUR_HUNDRED_WORD_REPLY = Array.from(
  { length: 400 },
  (_ignored, index) => `detail${String(index)}`,
).join(' ')
export const TWO_HUNDRED_CHARACTER_WORD = 'A'.repeat(200)
export const SUBMIT_KEYSTROKES = [
  { label: 'Alt+Enter', keystroke: '{Alt>}{Enter}{/Alt}' },
  { label: 'Command+Enter', keystroke: '{Meta>}{Enter}{/Meta}' },
  { label: 'Control+Enter', keystroke: '{Control>}{Enter}{/Control}' },
] as const

export function message(overrides: Partial<CommentMessageSnapshot>): CommentMessageSnapshot {
  return {
    id: 'M-01',
    author: 'human',
    body: 'Say it plainer.',
    createdAt: '2026-11-20T09:00:00.000Z',
    ...overrides,
  }
}

export function thread(overrides: Partial<CommentThreadSnapshot>): CommentThreadSnapshot {
  return {
    id: 'T-01',
    epicSlug: 'software-factory-ux',
    docType: 'prd',
    anchor: PASSAGE,
    anchorState: 'attached',
    status: 'open',
    messages: [
      message({}),
      message({ id: 'M-02', author: 'agent', body: 'Plainer wording below.' }),
    ],
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-11-20T10:00:00.000Z',
    ...overrides,
  }
}

export function discussionThreads(): readonly CommentThreadSnapshot[] {
  return Array.from({ length: DISCUSSION_THREAD_COUNT }, (_ignored, index) => {
    const ordinal = index + 1
    const id = `T-${String(ordinal).padStart(2, '0')}`
    return thread({
      id,
      status: index % RESOLVED_THREAD_STEP === 0 ? 'resolved' : 'open',
      messages: [message({ id: `M-${id}`, body: `Point ${String(ordinal)} on the frosting.` })],
    })
  })
}

export interface RenderMarginOverrides {
  readonly docType?: PlanningDocumentType
  readonly threads?: readonly CommentThreadSnapshot[]
  readonly selectedThreadId?: string | undefined
  readonly draftAnchor?: TextPassageAnchor | undefined
  readonly passageTops?: Readonly<Record<string, number>>
  readonly busy?: boolean
  readonly showResolved?: boolean
  readonly onShowResolvedChange?: (show: boolean) => void
}

function attachSeat(element: HTMLDivElement | null): void {
  if (element !== null) {
    Object.defineProperty(element, 'scrollTo', { configurable: true, value: () => undefined })
  }
}

function WorkspaceScrollSeat({ children }: Readonly<{ readonly children: ReactNode }>): ReactElement {
  return (
    <div data-workspace-scroll="" ref={attachSeat}>
      {children}
    </div>
  )
}

export interface RenderedMargin {
  readonly onSelectThread: Mock
  readonly onRevealPassage: Mock
  readonly onCreateThread: Mock
  readonly onReplyThread: Mock
  readonly onMarkThreadRead: Mock
  readonly onResolveThread: Mock
  readonly onReopenThread: Mock
  readonly onCollapse: Mock
  readonly onCancelDraftThread: Mock
  readonly rerenderThreads: (threads: readonly CommentThreadSnapshot[]) => void
  readonly rerenderSelectedThread: (threadId: string | undefined) => void
  readonly rerenderPassageTops: (passageTops: Readonly<Record<string, number>>) => void
  readonly unmount: () => void
}

export function renderMargin(overrides: Readonly<RenderMarginOverrides> = {}): RenderedMargin {
  const handlers = {
    onSelectThread: vi.fn(),
    onRevealPassage: vi.fn(),
    onCreateThread: vi.fn(async () => undefined),
    onReplyThread: vi.fn(async () => undefined),
    onMarkThreadRead: vi.fn(async () => undefined),
    onResolveThread: vi.fn(async () => undefined),
    onReopenThread: vi.fn(async () => undefined),
    onCollapse: vi.fn(),
    onCancelDraftThread: vi.fn(),
  }
  const props: CommentThreadsMarginProps = {
    docType: overrides.docType ?? 'prd',
    threads: overrides.threads ?? [thread({})],
    selectedThreadId: overrides.selectedThreadId,
    draftAnchor: overrides.draftAnchor,
    passageTops: overrides.passageTops ?? {},
    busy: overrides.busy ?? false,
    showResolved: overrides.showResolved,
    onShowResolvedChange: overrides.onShowResolvedChange,
    ...handlers,
  }
  const view = render(<CommentThreadsMargin {...props} />, { wrapper: WorkspaceScrollSeat })
  return {
    ...handlers,
    rerenderThreads: (threads: readonly CommentThreadSnapshot[]) => {
      view.rerender(<CommentThreadsMargin {...props} threads={threads} />)
    },
    rerenderSelectedThread: (threadId: string | undefined) => {
      view.rerender(<CommentThreadsMargin {...props} selectedThreadId={threadId} />)
    },
    rerenderPassageTops: (passageTops: Readonly<Record<string, number>>) => {
      view.rerender(<CommentThreadsMargin {...props} passageTops={passageTops} />)
    },
    unmount: view.unmount,
  }
}
