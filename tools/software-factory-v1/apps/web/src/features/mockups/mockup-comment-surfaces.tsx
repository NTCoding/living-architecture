import type { ReactElement } from 'react'
import { BottomStackComments } from './mockup-comment-bottom-stack'
import { DrawerComments } from './mockup-comment-drawer'
import { InsetPanelComments } from './mockup-comment-inset-panel'
import type { CommentSlots } from './mockup-comment-pieces'
import { PassageTabComments } from './mockup-comment-passage-tab'
import { PopoverComments } from './mockup-comment-popover'
import { SideCardComments } from './mockup-comment-side-card'
import { SplitComments } from './mockup-comment-split'
import { UnderPassageComments } from './mockup-comment-under-passage'

const COMMENT_SURFACE_TREATMENTS = [
  'side-card',
  'under-passage',
  'popover',
  'drawer',
  'split',
  'passage-tab',
  'bottom-stack',
  'inset-panel',
] as const

/** @riviere-role ui-component */
export type CommentSurfaceTreatment = (typeof COMMENT_SURFACE_TREATMENTS)[number]

/** @riviere-role ui-component */
export function mockupCommentSurfaceTreatments(): readonly CommentSurfaceTreatment[] {
  return COMMENT_SURFACE_TREATMENTS
}

/** @riviere-role ui-component */
export interface CommentSurfaceRowProps {
  readonly treatment: CommentSurfaceTreatment
  readonly slots: CommentSlots
  readonly onOpenThread: (threadId: string) => void
}

/** @riviere-role ui-component */
export function CommentSurfaceRow({
  treatment,
  slots,
  onOpenThread,
}: Readonly<CommentSurfaceRowProps>): ReactElement {
  switch (treatment) {
    case 'side-card':
      return <SideCardComments slots={slots} onOpenThread={onOpenThread} />
    case 'under-passage':
      return <UnderPassageComments slots={slots} onOpenThread={onOpenThread} />
    case 'popover':
      return <PopoverComments slots={slots} onOpenThread={onOpenThread} />
    case 'drawer':
      return <DrawerComments slots={slots} onOpenThread={onOpenThread} />
    case 'split':
      return <SplitComments slots={slots} onOpenThread={onOpenThread} />
    case 'passage-tab':
      return <PassageTabComments slots={slots} onOpenThread={onOpenThread} />
    case 'bottom-stack':
      return <BottomStackComments slots={slots} onOpenThread={onOpenThread} />
    case 'inset-panel':
      return <InsetPanelComments slots={slots} onOpenThread={onOpenThread} />
  }
}
