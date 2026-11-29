import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface GlassPanelProps {
  readonly elevated?: boolean | undefined
  readonly padding?: 'none' | 'sm' | 'md' | undefined
  readonly children: ReactNode
}

const PADDING_CLASSES = {
  none: '',
  sm: 'p-2.5',
  md: 'p-3.5',
} as const

/** @riviere-role ui-design-system-primitive */
export function GlassPanel({
  elevated = false,
  padding = 'md',
  children,
}: Readonly<GlassPanelProps>): ReactElement {
  const surfaceClass = elevated ? 'bg-[var(--cad-glass-hi)]' : ''
  return (
    <div className={`cad-glass-panel ${surfaceClass} ${PADDING_CLASSES[padding]}`}>
      {children}
    </div>
  )
}
