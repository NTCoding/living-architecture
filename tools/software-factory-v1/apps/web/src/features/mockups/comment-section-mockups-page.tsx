import { useState, type ReactElement } from 'react'
import {
  CommentSurfaceRow,
  mockupCommentSurfaceTreatments,
  type CommentSurfaceTreatment,
} from './mockup-comment-surfaces'
import type { CommentSlots } from './mockup-comment-pieces'
import { ThreadModal, type MockupThread } from './mockup-thread-card'
import { MockupEpicBadge } from './mockup-workspace-shell'

/** @riviere-role ui-page */
const PROBLEM_COMMENT: MockupThread = {
  id: 'C-01',
  quote: 'Nothing in the repository says which epic is waiting on the maintainer',
  status: 'open',
  messages: 2,
  lastReply: 'JUST NOW',
  unread: 1,
  you: 'That sentence is a claim about the product. Say what I cannot do instead.',
  agent:
    'Changed to what you cannot do. I also want your ruling on the wording before I touch the section again.',
  options: [
    { label: 'Nothing tells me which epic is waiting', detail: 'Names the thing you cannot do.' },
    { label: 'I have to run a command per epic', detail: 'Names the cost instead.' },
  ],
}

/** @riviere-role ui-page */
const MAINTAINER_COMMENT: MockupThread = {
  id: 'C-02',
  quote: 'The maintainer who runs this repository alone',
  status: 'resolved',
  messages: 2,
  lastReply: 'YESTERDAY',
  unread: 0,
  you: 'Name the person, not the role.',
  agent: 'Named. Resolve this when you are happy.',
}

const COMMENT_SLOTS: CommentSlots = {
  maintainer: { ordinal: 1, comment: MAINTAINER_COMMENT },
  problem: { ordinal: 2, comment: PROBLEM_COMMENT },
}

interface CommentSurfaceShowcase {
  readonly ordinal: string
  readonly name: string
  readonly difference: string
  readonly position: string
  readonly opens: string
  readonly shape: string
}

const COMMENT_SURFACE_SHOWCASES: Readonly<Record<CommentSurfaceTreatment, CommentSurfaceShowcase>> =
  {
    'side-card': {
      ordinal: '01',
      name: 'Side card',
      difference:
        'The comment is a card in the margin beside the passage, and a number marks the passage in the text so the pair is read side by side.',
      position: 'Beside the passage',
      opens: 'In place, in the margin',
      shape: 'Card',
    },
    'under-passage': {
      ordinal: '02',
      name: 'Under the passage',
      difference:
        'The comment is a surface pushed into the text flow directly under the paragraph it is about, the way a footnote opens in place.',
      position: 'Directly under the paragraph',
      opens: 'In place, under the text',
      shape: 'Footnote insert',
    },
    popover: {
      ordinal: '03',
      name: 'Popover',
      difference:
        'The passage carries a numbered marker and the comment floats above the page in a bubble anchored to that marker.',
      position: 'Above the passage',
      opens: 'In a popover',
      shape: 'Bubble',
    },
    drawer: {
      ordinal: '04',
      name: 'Drawer',
      difference:
        'The comments are a drawer pulled out of the right edge, lying over a document that still runs the full width of the page.',
      position: 'Off the right edge, over the page',
      opens: 'Slid out of the edge',
      shape: 'Drawer',
    },
    split: {
      ordinal: '05',
      name: 'Split',
      difference:
        'The page is split in two: the document on the left, one comment at full height on the right, and a list to move between them.',
      position: 'Beside the page, full height',
      opens: 'In a split view',
      shape: 'Pane',
    },
    'passage-tab': {
      ordinal: '06',
      name: 'Passage tab',
      difference:
        'A tab sits on the right edge of the passage block and the comment hangs off that tab, so the surface belongs to the sentence instead of the page.',
      position: 'On the right edge of the passage',
      opens: 'Off a tab',
      shape: 'Tab',
    },
    'bottom-stack': {
      ordinal: '07',
      name: 'Bottom stack',
      difference:
        'The comments are strips docked at the foot of the page, and each one repeats the passage it is anchored to above.',
      position: 'At the foot of the page',
      opens: 'Docked at the bottom',
      shape: 'Strip',
    },
    'inset-panel': {
      ordinal: '08',
      name: 'Inset panel',
      difference:
        'The comments sit in a recess cut into the right of the page, below the surface of the document, under a shadow instead of over one.',
      position: 'Inside the page, below its surface',
      opens: 'In place, in the page',
      shape: 'Recess',
    },
  }

function SurfaceFacets({
  showcase,
}: Readonly<{ readonly showcase: CommentSurfaceShowcase }>): ReactElement {
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-2 font-mono text-[10.5px] tracking-wider uppercase">
      <span data-surface-facet="position" className="text-[var(--cad-ink)]">
        {showcase.position}
      </span>
      <span aria-hidden="true" className="text-[var(--cad-ink-2)]">
        ·
      </span>
      <span data-surface-facet="opens" className="text-[var(--cad-ink-2)]">
        {showcase.opens}
      </span>
      <span aria-hidden="true" className="text-[var(--cad-ink-2)]">
        ·
      </span>
      <span data-surface-facet="shape" className="font-semibold text-[var(--cad-blue-ink)]">
        {showcase.shape}
      </span>
    </p>
  )
}

/** @riviere-role ui-page */
export function CommentSectionMockupsPage(): ReactElement {
  const [openThreadId, setOpenThreadId] = useState<string | null>(null)
  const openedThread = [MAINTAINER_COMMENT, PROBLEM_COMMENT].find(
    (comment) => comment.id === openThreadId,
  )
  return (
    <section aria-label="Comment section mockups" className="space-y-5">
      <div className="flex items-center gap-2.5">
        <MockupEpicBadge />
        <h1 className="m-0 font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
          Where the comment sits
        </h1>
      </div>

      <p className="m-0 max-w-[680px] text-[13px] leading-normal text-[var(--cad-ink)]">
        Eight ways to attach a comment to a passage of the Problem definition. Every one puts the
        comment on its own surface, sets the comment message at 13px against a 15px document body,
        and holds the same two comments against the same document. Read down the column to compare
        where the comment sits, how it opens and what shape its surface is.
      </p>

      {mockupCommentSurfaceTreatments().map((treatment) => {
        const showcase = COMMENT_SURFACE_SHOWCASES[treatment]
        return (
          <article
            key={treatment}
            aria-label={`Option ${showcase.ordinal} ${showcase.name}`}
            className="space-y-2"
          >
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="font-mono text-[26px] leading-none font-semibold text-[var(--cad-blue-ink)]">
                {showcase.ordinal}
              </span>
              <h2 className="m-0 font-head text-[15px] font-bold text-[var(--cad-ink)]">
                {showcase.name}
              </h2>
              <p className="m-0 max-w-[720px] text-[13px] leading-normal text-[var(--cad-ink)]">
                {showcase.difference}
              </p>
            </div>
            <SurfaceFacets showcase={showcase} />
            <CommentSurfaceRow
              treatment={treatment}
              slots={COMMENT_SLOTS}
              onOpenThread={setOpenThreadId}
            />
          </article>
        )
      })}

      {openedThread === undefined ? null : (
        <ThreadModal
          thread={openedThread}
          open
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setOpenThreadId(null)
            }
          }}
        />
      )}
    </section>
  )
}
