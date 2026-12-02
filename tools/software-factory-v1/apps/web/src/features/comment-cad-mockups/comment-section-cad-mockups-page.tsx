import { useState, type ReactElement } from 'react'
import {
  CadEpicBadge,
  CadThreadModal,
  type CadCommentSlots,
  type CadCommentThread,
} from './comment-cad-pieces'
import {
  CadCommentSurfaceRow,
  cadCommentTreatments,
  type CadCommentTreatment,
} from './comment-cad-surfaces'

/** @riviere-role ui-page */
const PROBLEM_COMMENT: CadCommentThread = {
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
const MAINTAINER_COMMENT: CadCommentThread = {
  id: 'C-02',
  quote: 'The maintainer who runs this repository alone',
  status: 'resolved',
  messages: 2,
  lastReply: 'YESTERDAY',
  unread: 0,
  you: 'Name the person, not the role.',
  agent: 'Named. Resolve this when you are happy.',
}

const COMMENT_SLOTS: CadCommentSlots = {
  maintainer: { ordinal: 1, comment: MAINTAINER_COMMENT },
  problem: { ordinal: 2, comment: PROBLEM_COMMENT },
}

interface CadSurfaceShowcase {
  readonly ordinal: string
  readonly name: string
  readonly difference: string
  readonly material: string
  readonly elevation: string
  readonly connection: string
}

const CAD_SURFACE_SHOWCASES: Readonly<Record<CadCommentTreatment, CadSurfaceShowcase>> = {
  'liquid-prism': {
    ordinal: '01',
    name: 'Liquid Glass Prism',
    difference:
      'Thick refractive glass slabs hover above the blueprint grid beside the paper sheet, wired to the document edge by concentric CAD reticles and lifting in Z-depth when focused.',
    material: 'Refractive frosted prism',
    elevation: 'High floating Z-stack',
    connection: 'Reticle leader wire',
  },
  'navy-slate': {
    ordinal: '02',
    name: 'Navy Telemetry Slate',
    difference:
      'Full material inversion: comments live on the smoked-navy Command Chrome layer hovering beside the daylight document, so commentary can never blend into prose.',
    material: 'Smoked-navy command glass',
    elevation: 'Deep obsidian float',
    connection: 'Command chrome inversion',
  },
  'callout-plate': {
    ordinal: '03',
    name: 'CAD Callout Plate',
    difference:
      'Double-rimmed acrylic callout plates straddle the right edge of the document sheet, casting a crisp 3D shadow onto the paper margin without obscuring a single word.',
    material: 'Double-framed acrylic halo',
    elevation: 'Paper-edge overhang',
    connection: '45° drafting elbow',
  },
  'liquid-dock': {
    ordinal: '04',
    name: 'Tinted Liquid Glass Dock',
    difference:
      'A sapphire-tinted translucent glass vessel anchors the right rail with a vertical CAD ruler; inactive threads sit flush while the active comment physically extrudes outward in 3D.',
    material: 'Sapphire frosted vessel',
    elevation: 'Active 3D extrusion',
    connection: 'Vertical datum rail',
  },
  'acetate-deck': {
    ordinal: '05',
    name: 'Layered Acetate Deck',
    difference:
      'Comments stack as floating translucent folios capped with a deep-navy CAD bezel; secondary threads visibly peek behind on a lower plane and swap forward via the layer switcher.',
    material: 'Navy-capped glass folio',
    elevation: 'Stacked 3D planes',
    connection: 'Layer datum switcher',
  },
}

function SurfaceFacets({
  showcase,
}: Readonly<{ readonly showcase: CadSurfaceShowcase }>): ReactElement {
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-2 font-mono text-[10.5px] tracking-wider uppercase">
      <span data-surface-facet="material" className="text-[var(--cad-ink)]">
        {showcase.material}
      </span>
      <span aria-hidden="true" className="text-[var(--cad-ink-2)]">
        ·
      </span>
      <span data-surface-facet="elevation" className="text-[var(--cad-ink-2)]">
        {showcase.elevation}
      </span>
      <span aria-hidden="true" className="text-[var(--cad-ink-2)]">
        ·
      </span>
      <span data-surface-facet="connection" className="font-semibold text-[var(--cad-blue-ink)]">
        {showcase.connection}
      </span>
    </p>
  )
}

/** @riviere-role ui-page */
export function CommentSectionCadMockupsPage(): ReactElement {
  const [openThreadId, setOpenThreadId] = useState<string | null>(null)
  const openedThread = [MAINTAINER_COMMENT, PROBLEM_COMMENT].find(
    (comment) => comment.id === openThreadId,
  )
  return (
    <section aria-label="Living CAD comment section mockups" className="space-y-8 pb-10">
      <div className="space-y-1.5">
        <div className="flex items-center gap-2.5">
          <CadEpicBadge />
          <h1 className="m-0 font-head text-[20px] font-bold tracking-tight text-[var(--cad-ink)]">
            Right-side comment surfaces — Living CAD
          </h1>
        </div>

        <p className="m-0 max-w-[740px] text-[13px] leading-normal text-[var(--cad-ink)]">
          Five right-margin concepts designed to separate commentary unmistakably from the flat
          daylight document sheet using optical glass refraction, material contrast, 3D elevation,
          and precision CAD drafting geometry. Click any passage or comment to shift active focus,
          or press Open to view the full thread.
        </p>
      </div>

      {cadCommentTreatments().map((treatment) => {
        const showcase = CAD_SURFACE_SHOWCASES[treatment]
        return (
          <article
            key={treatment}
            aria-label={`Option ${showcase.ordinal} ${showcase.name}`}
            className="space-y-2.5"
          >
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="font-mono text-[26px] leading-none font-semibold text-[var(--cad-blue-ink)]">
                {showcase.ordinal}
              </span>
              <h2 className="m-0 font-head text-[15px] font-bold text-[var(--cad-ink)]">
                {showcase.name}
              </h2>
              <p className="m-0 max-w-[740px] text-[13px] leading-normal text-[var(--cad-ink)]">
                {showcase.difference}
              </p>
            </div>
            <SurfaceFacets showcase={showcase} />
            <CadCommentSurfaceRow
              treatment={treatment}
              slots={COMMENT_SLOTS}
              onOpenThread={setOpenThreadId}
            />
          </article>
        )
      })}

      {openedThread === undefined ? null : (
        <CadThreadModal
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
