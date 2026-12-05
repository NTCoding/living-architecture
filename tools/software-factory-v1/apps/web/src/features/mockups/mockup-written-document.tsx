import type { ReactElement, ReactNode } from 'react'
import { GlassPanel } from '../../design-system/primitives'
import { MockupSection } from './mockup-artifact-blocks'

const MAINTAINER_PASSAGE_ANCHOR = 'C-02'
const PROBLEM_PASSAGE_ANCHOR = 'C-01'

const DOCUMENT_BODY_CLASSES = 'm-0 text-[15px] leading-[1.7]'

/** @riviere-role ui-component */
export interface MockupWrittenDocumentProps {
  readonly maintainerMarker?: ReactNode | undefined
  readonly maintainerAfter?: ReactNode | undefined
  readonly problemMarker?: ReactNode | undefined
  readonly problemAfter?: ReactNode | undefined
}

/** @riviere-role ui-component */
export function MockupWrittenDocument({
  maintainerMarker,
  maintainerAfter,
  problemMarker,
  problemAfter,
}: Readonly<MockupWrittenDocumentProps>): ReactElement {
  return (
    <>
      <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
        Problem definition
      </h2>
      <p className="m-0 mb-4 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
        Written from your 6 answers
      </p>

      <MockupSection title="1. Who has the problem">
        <p className={DOCUMENT_BODY_CLASSES}>
          <span
            className="cad-inline-thread-highlight"
            data-passage-anchor={MAINTAINER_PASSAGE_ANCHOR}
          >
            The maintainer who runs this repository alone
          </span>
          , with AI agents doing the implementation work.{maintainerMarker}
        </p>
        {maintainerAfter}
      </MockupSection>

      <MockupSection title="2. What is the problem">
        <p className={DOCUMENT_BODY_CLASSES}>
          Six epics are in flight at once and the state of each one lives in a file that only a
          command can read.{' '}
          <span
            className="cad-inline-thread-highlight"
            data-passage-anchor={PROBLEM_PASSAGE_ANCHOR}
          >
            Nothing in the repository says which epic is waiting on the maintainer.
          </span>
          {problemMarker}
        </p>
        {problemAfter}
      </MockupSection>

      <MockupSection title="3. Where and when it happens">
        <p className={DOCUMENT_BODY_CLASSES}>
          At the maintainer's desk, at the start of a session, after the agents have run overnight.
        </p>
      </MockupSection>
    </>
  )
}

/** @riviere-role ui-component */
export function MockupDocumentColumn(
  props: Readonly<MockupWrittenDocumentProps>,
): ReactElement {
  return (
    <div className="min-w-0 flex-1" data-document-column="">
      <GlassPanel elevated padding="md">
        <article className="cad-prose-measure mx-auto">
          <MockupWrittenDocument {...props} />
        </article>
      </GlassPanel>
    </div>
  )
}
