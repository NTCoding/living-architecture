import type { ReactElement } from 'react'
import {
  StudyEpicBadge,
  type StudyCommentSlots,
  type StudyCommentThread,
  type CommentSurfaceStudy,
} from './study-pieces'
import { RailSurfaceComments } from './rail-surface-comments'
import { VellumSurfaceComments } from './vellum-surface-comments'
import { PlateSurfaceComments } from './plate-surface-comments'
import { ReadoutSurfaceComments } from './readout-surface-comments'
import { CardSurfaceComments } from './card-surface-comments'
import { RollSurfaceComments } from './roll-surface-comments'
import '../../design-system/tokens/comment-surfaces-mockups.css'

/** @riviere-role ui-page */
const PROBLEM_COMMENT: StudyCommentThread = {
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
const MAINTAINER_COMMENT: StudyCommentThread = {
  id: 'C-02',
  quote: 'The maintainer who runs this repository alone',
  status: 'resolved',
  messages: 2,
  lastReply: 'YESTERDAY',
  unread: 0,
  you: 'Name the person, not the role.',
  agent: 'Named. Resolve this when you are happy.',
}

const COMMENT_SLOTS: StudyCommentSlots = {
  maintainer: { ordinal: 1, comment: MAINTAINER_COMMENT },
  problem: { ordinal: 2, comment: PROBLEM_COMMENT },
}

const MACHINED_RAIL_STUDY: CommentSurfaceStudy = {
  ordinal: '01',
  name: 'Machined Aluminium Rail',
  difference:
    'A brushed alloy rail is bolted down the right edge of the sheet and each comment is sunk into a milled slot, so commentary is physical hardware rather than anything floating over the page.',
  material: 'Bead-blasted 6061 aluminium',
  construction: 'Sunk slot, chamfered lip, stamped serial',
  connection: 'Stamped passage tick and leader wire',
}

const BLUEPRINT_VELLUM_STUDY: CommentSurfaceStudy = {
  ordinal: '02',
  name: 'Blueprint Vellum Strip',
  difference:
    'A translucent cyan drafting strip is taped down over the margin and the comment is stencilled onto it, so the note reads as a drawing revision attached to the sheet rather than a panel beside it.',
  material: 'Translucent drafting vellum',
  construction: 'Taped edges, boxed title block, registration cross',
  connection: 'Registration mark pinning strip to passage',
}

const RIVETED_PLATE_STUDY: CommentSurfaceStudy = {
  ordinal: '03',
  name: 'Riveted Inspection Plate',
  difference:
    'An engraved steel plate is fixed to the margin with four dome rivets and the comment is cut into the metal rather than printed on it, so the note reads as a plate bolted to the machine.',
  material: 'Engraved steel plate',
  construction: 'Four dome rivets, milled border, engraved serial',
  connection: 'Witness line with an arrowhead to the passage',
}

const PHOSPHOR_READOUT_STUDY: CommentSurfaceStudy = {
  ordinal: '04',
  name: 'Phosphor Readout',
  difference:
    'A dark console bezel holds a recessed glass screen and the comment burns on it in phosphor green with a scanline, so the margin reads as a live instrument rather than a note.',
  material: 'Phosphor glass in a dark bezel',
  construction: 'Recessed screen, scanline, status glyph column',
  connection: 'Signal trace to the passage',
}

const PUNCHED_CARD_STUDY: CommentSurfaceStudy = {
  ordinal: '05',
  name: 'Punched Card in a Steel Frame',
  difference:
    'The comment is printed on a punched card held in a steel frame, with a column of punched holes down its edge, so it reads as a work card pulled from the machine and clipped to the job.',
  material: 'Card stock in a steel frame',
  construction: 'Punch column, clipped frame, stamped card id',
  connection: 'Threaded cord to the passage',
}

const PLOTTER_ROLL_STUDY: CommentSurfaceStudy = {
  ordinal: '06',
  name: 'Plotter Paper Roll',
  difference:
    'The comment is plotted on a narrow roll of paper that unrolls down the margin from a spool at the top, ending on a torn perforation, so the note reads as machine output rather than a note.',
  material: 'Plotter paper from a spool',
  construction: 'Unrolling sheet, torn perforation at the foot',
  connection: 'Tear line to the passage',
}

function StudyFacets({ study }: Readonly<{ readonly study: CommentSurfaceStudy }>): ReactElement {
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-2 font-mono text-[10.5px] tracking-wider uppercase">
      <span data-surface-facet="material" className="text-[var(--cad-ink)]">
        {study.material}
      </span>
      <span aria-hidden="true" className="text-[var(--cad-ink-2)]">
        ·
      </span>
      <span data-surface-facet="construction" className="text-[var(--cad-ink-2)]">
        {study.construction}
      </span>
      <span aria-hidden="true" className="text-[var(--cad-ink-2)]">
        ·
      </span>
      <span data-surface-facet="connection" className="font-semibold text-[var(--cad-blue-ink)]">
        {study.connection}
      </span>
    </p>
  )
}

/** @riviere-role ui-page */
export function CommentSurfacesMockupsPage(): ReactElement {
  return (
    <section aria-label="Comment surface studies" className="space-y-8 pb-10">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2.5">
          <StudyEpicBadge />
          <h1 className="m-0 font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
            Right-margin comment surfaces — six studies
          </h1>
        </div>
        <p className="m-0 max-w-[740px] text-[13px] leading-normal text-[var(--cad-ink)]">
          Six ways to hold the same two comments beside the same problem-definition sheet, with the
          comment always on the right and only the surface changing. Click a passage in the document
          or a comment's serial to move the active mark.
        </p>
      </div>

      <article aria-label="Option 01 Machined Aluminium Rail" className="space-y-2.5">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="font-mono text-[26px] leading-none font-semibold text-[var(--cad-blue-ink)]">
            {MACHINED_RAIL_STUDY.ordinal}
          </span>
          <h2 className="m-0 font-head text-[15px] font-bold text-[var(--cad-ink)]">
            {MACHINED_RAIL_STUDY.name}
          </h2>
          <p className="m-0 max-w-[740px] text-[13px] leading-normal text-[var(--cad-ink)]">
            {MACHINED_RAIL_STUDY.difference}
          </p>
        </div>
        <StudyFacets study={MACHINED_RAIL_STUDY} />
        <RailSurfaceComments slots={COMMENT_SLOTS} />
      </article>

      <article aria-label="Option 03 Riveted Inspection Plate" className="space-y-2.5">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="font-mono text-[26px] leading-none font-semibold text-[var(--cad-blue-ink)]">
            {RIVETED_PLATE_STUDY.ordinal}
          </span>
          <h2 className="m-0 font-head text-[15px] font-bold text-[var(--cad-ink)]">
            {RIVETED_PLATE_STUDY.name}
          </h2>
          <p className="m-0 max-w-[740px] text-[13px] leading-normal text-[var(--cad-ink)]">
            {RIVETED_PLATE_STUDY.difference}
          </p>
        </div>
        <StudyFacets study={RIVETED_PLATE_STUDY} />
        <PlateSurfaceComments slots={COMMENT_SLOTS} />
      </article>

      <article aria-label="Option 04 Phosphor Readout" className="space-y-2.5">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="font-mono text-[26px] leading-none font-semibold text-[var(--cad-blue-ink)]">
            {PHOSPHOR_READOUT_STUDY.ordinal}
          </span>
          <h2 className="m-0 font-head text-[15px] font-bold text-[var(--cad-ink)]">
            {PHOSPHOR_READOUT_STUDY.name}
          </h2>
          <p className="m-0 max-w-[740px] text-[13px] leading-normal text-[var(--cad-ink)]">
            {PHOSPHOR_READOUT_STUDY.difference}
          </p>
        </div>
        <StudyFacets study={PHOSPHOR_READOUT_STUDY} />
        <ReadoutSurfaceComments slots={COMMENT_SLOTS} />
      </article>

      <article aria-label="Option 05 Punched Card in a Steel Frame" className="space-y-2.5">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="font-mono text-[26px] leading-none font-semibold text-[var(--cad-blue-ink)]">
            {PUNCHED_CARD_STUDY.ordinal}
          </span>
          <h2 className="m-0 font-head text-[15px] font-bold text-[var(--cad-ink)]">
            {PUNCHED_CARD_STUDY.name}
          </h2>
          <p className="m-0 max-w-[740px] text-[13px] leading-normal text-[var(--cad-ink)]">
            {PUNCHED_CARD_STUDY.difference}
          </p>
        </div>
        <StudyFacets study={PUNCHED_CARD_STUDY} />
        <CardSurfaceComments slots={COMMENT_SLOTS} />
      </article>

      <article aria-label="Option 06 Plotter Paper Roll" className="space-y-2.5">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="font-mono text-[26px] leading-none font-semibold text-[var(--cad-blue-ink)]">
            {PLOTTER_ROLL_STUDY.ordinal}
          </span>
          <h2 className="m-0 font-head text-[15px] font-bold text-[var(--cad-ink)]">
            {PLOTTER_ROLL_STUDY.name}
          </h2>
          <p className="m-0 max-w-[740px] text-[13px] leading-normal text-[var(--cad-ink)]">
            {PLOTTER_ROLL_STUDY.difference}
          </p>
        </div>
        <StudyFacets study={PLOTTER_ROLL_STUDY} />
        <RollSurfaceComments slots={COMMENT_SLOTS} />
      </article>

      <article aria-label="Option 02 Blueprint Vellum Strip" className="space-y-2.5">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="font-mono text-[26px] leading-none font-semibold text-[var(--cad-blue-ink)]">
            {BLUEPRINT_VELLUM_STUDY.ordinal}
          </span>
          <h2 className="m-0 font-head text-[15px] font-bold text-[var(--cad-ink)]">
            {BLUEPRINT_VELLUM_STUDY.name}
          </h2>
          <p className="m-0 max-w-[740px] text-[13px] leading-normal text-[var(--cad-ink)]">
            {BLUEPRINT_VELLUM_STUDY.difference}
          </p>
        </div>
        <StudyFacets study={BLUEPRINT_VELLUM_STUDY} />
        <VellumSurfaceComments slots={COMMENT_SLOTS} />
      </article>
    </section>
  )
}
