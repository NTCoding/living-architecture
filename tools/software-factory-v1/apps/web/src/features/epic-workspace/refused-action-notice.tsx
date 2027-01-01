import type { ReactElement } from 'react'
import { ErrorNotice } from '../../design-system/primitives'

/** @riviere-role ui-component */
export function RefusedActionNotice({
  title,
  refusal,
}: Readonly<{
  readonly title: string
  readonly refusal: string | undefined
}>): ReactElement | null {
  if (refusal === undefined) {
    return null
  }
  return (
    <div className="cad-notice-seat">
      <ErrorNotice title={title} message={refusal} />
    </div>
  )
}
