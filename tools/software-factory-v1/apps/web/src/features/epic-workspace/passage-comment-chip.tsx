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
  readonly onLeave: () => void
}

/**
 * The press keeps the focus in the document, so the passage stays selected until the comment opens.
 * @riviere-role ui-component
 */
export function PassageCommentChip({
  chip,
  onComment,
  onLeave,
}: Readonly<PassageCommentChipProps>): ReactElement {
  return (
    <span
      data-passage-comment-chip
      className="absolute z-10 rounded-cad bg-white"
      style={{
        top: `${String(chip.top)}px`,
        left: `${String(chip.left)}px`,
        transform: 'translateX(-100%)',
      }}
      onMouseDown={(event) => {
        event.preventDefault()
      }}
      onBlur={onLeave}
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
