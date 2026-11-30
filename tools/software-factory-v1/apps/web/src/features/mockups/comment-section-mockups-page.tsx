import { useState, type ReactElement } from 'react'
import {
  CommentMarginRow,
  mockupCommentMarginTreatments,
  type CommentMarginTreatment,
} from './mockup-comment-margins'
import { ThreadModal, type MockupThread } from './mockup-thread-card'
import { MockupEpicBadge } from './mockup-workspace-shell'

/** @riviere-role ui-page */
const COMMENT_SECTION_THREADS: readonly MockupThread[] = [
  {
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
  },
  {
    id: 'C-02',
    quote: 'The maintainer who runs this repository alone',
    status: 'resolved',
    messages: 2,
    lastReply: 'YESTERDAY',
    unread: 0,
    you: 'Name the person, not the role.',
    agent: 'Named. Resolve this when you are happy.',
  },
]

interface CommentMarginShowcase {
  readonly ordinal: string
  readonly name: string
  readonly difference: string
}

const COMMENT_MARGIN_SHOWCASES: Readonly<Record<CommentMarginTreatment, CommentMarginShowcase>> = {
  vellum: {
    ordinal: '01',
    name: 'Vellum',
    difference:
      'The column is a warm second sheet with one hairline on its left edge and flat ruled entries, so it reads as another sheet of paper rather than another card.',
  },
  floating: {
    ordinal: '02',
    name: 'Floating',
    difference:
      'No border and a real shadow, so each comment is lifted off the canvas the way Google Docs floats a note.',
  },
  connector: {
    ordinal: '03',
    name: 'Connector',
    difference:
      'A drawn line runs from each comment to the sentence it is about, so the link between the text and the comment is visible.',
  },
  marker: {
    ordinal: '04',
    name: 'Marker',
    difference:
      'A numbered marker sits on the passage and the whole thread opens on it, so no comment lives in a column at all.',
  },
  spine: {
    ordinal: '05',
    name: 'Spine',
    difference:
      'The column folds into a narrow navy spine on the right edge, and the cards pull out of it with a count on the spine.',
  },
  'drafting-layer': {
    ordinal: '06',
    name: 'Drafting Layer',
    difference:
      'The column is a tinted band with no cards, and each entry leads with the passage it marks, so it reads as a layer under the document instead of a column beside it.',
  },
  slips: {
    ordinal: '07',
    name: 'Slips',
    difference:
      'Off-white slips with a punched edge, a perforation and a mono header, so each comment reads as a works order on a factory floor.',
  },
  log: {
    ordinal: '08',
    name: 'Log',
    difference:
      'No cards at all: a monospace log with a caret and a rule between entries, so it reads as machine output rather than a conversation.',
  },
}

/** @riviere-role ui-page */
export function CommentSectionMockupsPage(): ReactElement {
  const [openThreadId, setOpenThreadId] = useState<string | null>(null)
  const openedThread = COMMENT_SECTION_THREADS.find((thread) => thread.id === openThreadId)
  return (
    <section aria-label="Comment section mockups" className="space-y-4">
      <div className="flex items-center gap-2.5">
        <MockupEpicBadge />
        <h1 className="m-0 font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
          Comment column options
        </h1>
      </div>

      <p className="m-0 max-w-[680px] text-[13px] leading-normal text-[var(--cad-ink-2)]">
        Eight options for the comment column in the epic workspace. Every option holds the same two
        comments against the same document, and every option keeps the unread reply marker on the
        comment that has one. Compare the eight at 1440 wide, and read how each column separates
        itself from the sheet next to it.
      </p>

      {mockupCommentMarginTreatments().map((treatment) => {
        const showcase = COMMENT_MARGIN_SHOWCASES[treatment]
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
              <p className="m-0 max-w-[720px] text-[13px] leading-normal text-[var(--cad-ink-2)]">
                {showcase.difference}
              </p>
            </div>
            <CommentMarginRow
              treatment={treatment}
              threads={COMMENT_SECTION_THREADS}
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
