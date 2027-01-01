import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface ModalActionsProps {
  /** Why the last try failed. It stays beside the button that the person just used. */
  readonly problem?: ReactNode | undefined
  readonly children: ReactNode
}

/**
 * The buttons at the end of a window. They stay in view when the window is taller than the screen.
 * @riviere-role ui-design-system-primitive
 */
export function ModalActions({ problem, children }: Readonly<ModalActionsProps>): ReactElement {
  return (
    <div className="cad-floating-actions sticky -bottom-6 -mx-6 -mb-6 space-y-4 border-t border-[var(--cad-line)] bg-white px-6 py-4">
      {problem}
      <div className="flex justify-end gap-3">{children}</div>
    </div>
  )
}
