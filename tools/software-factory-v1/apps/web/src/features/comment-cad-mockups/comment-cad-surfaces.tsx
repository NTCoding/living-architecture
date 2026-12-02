import type { ReactElement } from 'react'
import { AcetateDeckComments } from './acetate-deck-comments'
import { CalloutPlateComments } from './callout-plate-comments'
import type { CadCommentSlots } from './comment-cad-pieces'
import { LiquidDockComments } from './liquid-dock-comments'
import { LiquidPrismComments } from './liquid-prism-comments'
import { NavySlateComments } from './navy-slate-comments'

const CAD_COMMENT_TREATMENTS = [
  'liquid-prism',
  'navy-slate',
  'callout-plate',
  'liquid-dock',
  'acetate-deck',
] as const

/** @riviere-role ui-component */
export type CadCommentTreatment = (typeof CAD_COMMENT_TREATMENTS)[number]

/** @riviere-role ui-component */
export function cadCommentTreatments(): readonly CadCommentTreatment[] {
  return CAD_COMMENT_TREATMENTS
}

/** @riviere-role ui-component */
export interface CadCommentSurfaceRowProps {
  readonly treatment: CadCommentTreatment
  readonly slots: CadCommentSlots
  readonly onOpenThread: (threadId: string) => void
}

/** @riviere-role ui-component */
export function CadCommentSurfaceRow({
  treatment,
  slots,
  onOpenThread,
}: Readonly<CadCommentSurfaceRowProps>): ReactElement {
  switch (treatment) {
    case 'liquid-prism':
      return <LiquidPrismComments slots={slots} onOpenThread={onOpenThread} />
    case 'navy-slate':
      return <NavySlateComments slots={slots} onOpenThread={onOpenThread} />
    case 'callout-plate':
      return <CalloutPlateComments slots={slots} onOpenThread={onOpenThread} />
    case 'liquid-dock':
      return <LiquidDockComments slots={slots} onOpenThread={onOpenThread} />
    case 'acetate-deck':
      return <AcetateDeckComments slots={slots} onOpenThread={onOpenThread} />
  }
}
