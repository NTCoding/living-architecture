import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface PanelProps {
  readonly padding?: 'none' | 'md' | undefined
  readonly children: ReactNode
}

const PADDING_CLASSES = {
  none: '',
  md: 'p-5',
} as const

/**
 * The white surface that holds the words of a page.
 * @riviere-role ui-design-system-primitive
 */
export function Panel({ padding = 'md', children }: Readonly<PanelProps>): ReactElement {
  return <div className={`cad-panel ${PADDING_CLASSES[padding]}`}>{children}</div>
}
