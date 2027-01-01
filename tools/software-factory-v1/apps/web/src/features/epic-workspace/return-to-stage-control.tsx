import { useState, type ReactElement } from 'react'
import { Button, Modal } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface ReturnToStageControlProps {
  readonly stageLabel: string
  readonly busy: boolean
  readonly onReturn: () => void
}

/**
 * @riviere-role ui-component
 * Takes the epic back to a finished stage. It asks first, because the approvals after that stage are
 * taken back too.
 */
export function ReturnToStageControl({
  stageLabel,
  busy,
  onReturn,
}: Readonly<ReturnToStageControlProps>): ReactElement {
  const [asking, setAsking] = useState(false)
  return (
    <>
      <Button
        type="button"
        size="sm"
        disabled={busy}
        onClick={() => {
          setAsking(true)
        }}
      >
        Return to this stage
      </Button>
      <Modal
        open={asking}
        onOpenChange={setAsking}
        title={`Return to ${stageLabel}?`}
        description="You approve this document and every document after it again. No document is deleted."
      >
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setAsking(false)
            }}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            variant="primary"
            onClick={() => {
              setAsking(false)
              onReturn()
            }}
          >
            Return
          </Button>
        </div>
      </Modal>
    </>
  )
}
