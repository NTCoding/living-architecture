import type { ReactElement } from 'react'
import { Button } from './button'
import { ErrorNotice } from './error-notice'

/** @riviere-role ui-design-system-primitive */
export interface RetryNoticeProps {
  readonly title: string
  readonly message: string
  readonly severity?: 'warning' | 'error' | undefined
  readonly onRetry: () => void
}

/**
 * Something that the page could not read, with a button to read it again.
 * @riviere-role ui-design-system-primitive
 */
export function RetryNotice({
  title,
  message,
  severity,
  onRetry,
}: Readonly<RetryNoticeProps>): ReactElement {
  return (
    <ErrorNotice
      title={title}
      message={message}
      severity={severity}
      action={
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
      }
    />
  )
}
