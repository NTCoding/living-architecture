import { useState, type ReactElement } from 'react'
import { Button, Modal, ModalActions } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface ConfirmedActionButtonProps {
  readonly label: string
  /** The question that the person answers before anything happens. */
  readonly question: string
  /** What happens then. */
  readonly consequence: string
  readonly confirmLabel: string
  readonly busy: boolean
  readonly variant?: 'primary' | 'secondary' | undefined
  /** Red for an action that does harm now. */
  readonly confirmVariant?: 'primary' | 'danger' | undefined
  readonly onConfirm: () => void
}

/**
 * A button for an action that is hard to take back. It asks first.
 * @riviere-role ui-component
 */
export function ConfirmedActionButton({
  label,
  question,
  consequence,
  confirmLabel,
  busy,
  variant,
  confirmVariant = 'primary',
  onConfirm,
}: Readonly<ConfirmedActionButtonProps>): ReactElement {
  const [asking, setAsking] = useState(false)
  return (
    <>
      <Button
        variant={variant}
        disabled={busy}
        onClick={() => {
          setAsking(true)
        }}
      >
        {label}
      </Button>
      <Modal open={asking} onOpenChange={setAsking} title={question} description={consequence}>
        <ModalActions>
          <Button
            onClick={() => {
              setAsking(false)
            }}
          >
            Cancel
          </Button>
          <Button
            variant={confirmVariant}
            onClick={() => {
              setAsking(false)
              onConfirm()
            }}
          >
            {confirmLabel}
          </Button>
        </ModalActions>
      </Modal>
    </>
  )
}
