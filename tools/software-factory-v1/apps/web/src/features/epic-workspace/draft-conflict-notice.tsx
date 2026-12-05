import type { ReactElement } from 'react'
import { Button, ErrorNotice } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface DraftConflictNoticeProps {
  readonly message: string
  readonly onReloadLatest: () => Promise<void>
  readonly onCopyDraft: () => void
}

/** @riviere-role ui-component */
export function DraftConflictNotice({
  message,
  onReloadLatest,
  onCopyDraft,
}: Readonly<DraftConflictNoticeProps>): ReactElement {
  return (
    <ErrorNotice
      title="Revision conflict detected"
      message={message}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => {
              void onReloadLatest()
            }}
          >
            Reload Latest
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={onCopyDraft}>
            Copy Your Draft
          </Button>
        </div>
      }
    />
  )
}
