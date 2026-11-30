import type { ReactElement, ReactNode } from 'react'
import { GlassPanel } from '../../design-system/primitives'
import { MockupSection } from './mockup-artifact-blocks'

const MAINTAINER_PASSAGE_THREAD_ID = 'C-02'
const PROBLEM_PASSAGE_THREAD_ID = 'C-01'

/** @riviere-role ui-component */
export type MockupPassage = 'maintainer' | 'problem'

const PASSAGE_THREAD_IDS: Readonly<Record<MockupPassage, string>> = {
  maintainer: MAINTAINER_PASSAGE_THREAD_ID,
  problem: PROBLEM_PASSAGE_THREAD_ID,
}

/** @riviere-role ui-component */
export function mockupPassageThreadId(passage: MockupPassage): string {
  return PASSAGE_THREAD_IDS[passage]
}

/** @riviere-role ui-component */
export interface MockupWrittenDocumentProps {
  readonly maintainerMarker?: ReactNode | undefined
  readonly problemMarker?: ReactNode | undefined
  readonly afterProblemPassage?: ReactNode | undefined
}

/** @riviere-role ui-component */
export function MockupWrittenDocument({
  maintainerMarker,
  problemMarker,
  afterProblemPassage,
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
        <p className="m-0">
          <span className="cad-inline-thread-highlight" data-passage-anchor={MAINTAINER_PASSAGE_THREAD_ID}>
            The maintainer who runs this repository alone
          </span>
          , with AI agents doing the implementation work.{maintainerMarker}
        </p>
      </MockupSection>

      <MockupSection title="2. What is the problem">
        <p className="m-0">
          Six epics are in flight at once and the state of each one lives in a file that only a
          command can read.{' '}
          <span className="cad-inline-thread-highlight" data-passage-anchor={PROBLEM_PASSAGE_THREAD_ID}>
            Nothing in the repository says which epic is waiting on the maintainer.
          </span>
          {problemMarker}
        </p>
        {afterProblemPassage}
      </MockupSection>

      <MockupSection title="3. Where and when it happens">
        <p className="m-0">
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
