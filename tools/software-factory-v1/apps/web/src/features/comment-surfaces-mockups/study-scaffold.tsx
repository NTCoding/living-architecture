import type { ReactElement, ReactNode } from 'react'
import { GlassPanel } from '../../design-system/primitives'

const MAINTAINER_PASSAGE_ANCHOR = 'C-02'
const PROBLEM_PASSAGE_ANCHOR = 'C-01'
const DOCUMENT_BODY_CLASSES = 'm-0 text-[15px] leading-[1.7]'

/** @riviere-role ui-component */
export interface StudyMockupDocumentProps {
  readonly activeAnchorId?: string | undefined
  readonly onSelectAnchor?: ((anchorId: string) => void) | undefined
  readonly maintainerMarker?: ReactNode | undefined
  readonly problemMarker?: ReactNode | undefined
}

function passageHighlightClass(anchorId: string, activeAnchorId: string | undefined): string {
  return anchorId === activeAnchorId
    ? 'cad-inline-thread-highlight cad-inline-thread-highlight-active'
    : 'cad-inline-thread-highlight'
}

function DocumentSection({
  title,
  children,
}: Readonly<{
  readonly title: string
  readonly children: ReactNode
}>): ReactElement {
  return (
    <section className="mb-6 last:mb-0">
      <div className="mb-2 flex items-center justify-between gap-3 border-b border-[var(--cad-line-soft)] pb-1">
        <h3 className="m-0 font-head text-[14px] font-semibold text-[var(--cad-ink)]">{title}</h3>
      </div>
      <div className="text-[12.5px] leading-relaxed text-[var(--cad-ink)]">{children}</div>
    </section>
  )
}

/** @riviere-role ui-component */
export function StudyMockupDocumentColumn({
  activeAnchorId,
  onSelectAnchor,
  maintainerMarker,
  problemMarker,
}: Readonly<StudyMockupDocumentProps>): ReactElement {
  return (
    <div className="min-w-0 flex-1" data-document-column="">
      <GlassPanel elevated padding="md">
        <article className="cad-prose-measure mx-auto">
          <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
            Problem definition
          </h2>
          <p className="m-0 mb-4 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
            Written from your 6 answers
          </p>

          <DocumentSection title="1. Who has the problem">
            <p className={DOCUMENT_BODY_CLASSES}>
              <span
                className={passageHighlightClass(MAINTAINER_PASSAGE_ANCHOR, activeAnchorId)}
                data-passage-anchor={MAINTAINER_PASSAGE_ANCHOR}
                onClick={
                  onSelectAnchor === undefined
                    ? undefined
                    : () => {
                        onSelectAnchor(MAINTAINER_PASSAGE_ANCHOR)
                      }
                }
              >
                The maintainer who runs this repository alone
              </span>
              , with AI agents doing the implementation work.{maintainerMarker}
            </p>
          </DocumentSection>

          <DocumentSection title="2. What is the problem">
            <p className={DOCUMENT_BODY_CLASSES}>
              Six epics are in flight at once and the state of each one lives in a file that only a
              command can read.{' '}
              <span
                className={passageHighlightClass(PROBLEM_PASSAGE_ANCHOR, activeAnchorId)}
                data-passage-anchor={PROBLEM_PASSAGE_ANCHOR}
                onClick={
                  onSelectAnchor === undefined
                    ? undefined
                    : () => {
                        onSelectAnchor(PROBLEM_PASSAGE_ANCHOR)
                      }
                }
              >
                Nothing in the repository says which epic is waiting on the maintainer.
              </span>
              {problemMarker}
            </p>
          </DocumentSection>

          <DocumentSection title="3. Where and when it happens">
            <p className={DOCUMENT_BODY_CLASSES}>
              At the maintainer's desk, at the start of a session, after the agents have run
              overnight.
            </p>
          </DocumentSection>
        </article>
      </GlassPanel>
    </div>
  )
}
