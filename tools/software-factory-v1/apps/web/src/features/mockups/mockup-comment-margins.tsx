import type { ReactElement } from 'react'
import { ConnectorMargin } from './mockup-margin-connector'
import { DraftingLayerMargin } from './mockup-margin-drafting-layer'
import { FloatingMargin } from './mockup-margin-floating'
import { LogMargin } from './mockup-margin-log'
import { MarkerMargin } from './mockup-margin-marker'
import { SlipsMargin } from './mockup-margin-slips'
import { SpineMargin } from './mockup-margin-spine'
import { VellumMargin } from './mockup-margin-vellum'
import type { MockupThread } from './mockup-thread-card'

const COMMENT_MARGIN_TREATMENTS = [
  'vellum',
  'floating',
  'connector',
  'marker',
  'spine',
  'drafting-layer',
  'slips',
  'log',
] as const

/** @riviere-role ui-component */
export type CommentMarginTreatment = (typeof COMMENT_MARGIN_TREATMENTS)[number]

/** @riviere-role ui-component */
export function mockupCommentMarginTreatments(): readonly CommentMarginTreatment[] {
  return COMMENT_MARGIN_TREATMENTS
}

/** @riviere-role ui-component */
export interface CommentMarginRowProps {
  readonly treatment: CommentMarginTreatment
  readonly threads: readonly MockupThread[]
  readonly onOpenThread: (threadId: string) => void
}

/** @riviere-role ui-component */
export function CommentMarginRow({
  treatment,
  threads,
  onOpenThread,
}: Readonly<CommentMarginRowProps>): ReactElement {
  switch (treatment) {
    case 'vellum':
      return <VellumMargin threads={threads} onOpenThread={onOpenThread} />
    case 'floating':
      return <FloatingMargin threads={threads} onOpenThread={onOpenThread} />
    case 'connector':
      return <ConnectorMargin threads={threads} onOpenThread={onOpenThread} />
    case 'marker':
      return <MarkerMargin threads={threads} onOpenThread={onOpenThread} />
    case 'spine':
      return <SpineMargin threads={threads} onOpenThread={onOpenThread} />
    case 'drafting-layer':
      return <DraftingLayerMargin threads={threads} onOpenThread={onOpenThread} />
    case 'slips':
      return <SlipsMargin threads={threads} onOpenThread={onOpenThread} />
    case 'log':
      return <LogMargin threads={threads} onOpenThread={onOpenThread} />
  }
}
