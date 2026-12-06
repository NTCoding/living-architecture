import type { TextPassageAnchor } from '@software-factory/planning-published-language'
import type { ReactElement } from 'react'
import { Button } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface PassageCommentChipPlacement {
  readonly anchor: TextPassageAnchor
  readonly top: number
  readonly left: number
}

/** @riviere-role ui-component */
export interface PassageCommentChipProps {
  readonly chip: PassageCommentChipPlacement
  readonly onComment: (anchor: TextPassageAnchor) => void
}

/** @riviere-role ui-component */
export function PassageCommentChip({
  chip,
  onComment,
}: Readonly<PassageCommentChipProps>): ReactElement {
  return (
    <span
      className="absolute z-10"
      style={{
        top: `${String(chip.top)}px`,
        left: `${String(chip.left)}px`,
        transform: 'translateX(-100%)',
      }}
    >
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={() => {
          onComment(chip.anchor)
        }}
      >
        Comment
      </Button>
    </span>
  )
}
