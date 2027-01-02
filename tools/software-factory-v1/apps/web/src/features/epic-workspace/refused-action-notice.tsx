import type { ReactElement } from 'react'
import { ErrorNotice } from '../../design-system/primitives'

/** @riviere-role ui-component */
export function RefusedActionNotice({
  refusal,
}: Readonly<{ readonly refusal: string | undefined }>): ReactElement | null {
  if (refusal === undefined) {
    return null
  }
  return (
    <div className="cad-notice-seat">
      <ErrorNotice title="Your change was not applied" message={refusal} />
    </div>
  )
}
