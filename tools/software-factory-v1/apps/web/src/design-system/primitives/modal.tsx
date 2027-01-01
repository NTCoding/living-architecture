import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface ModalProps {
  /** A wide modal is for reading a whole document. */
  readonly size?: 'narrow' | 'wide' | undefined
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly title: string
  readonly description?: string | undefined
  readonly children: ReactNode
}

const SIZE_CLASSES = {
  narrow: 'max-w-[540px]',
  wide: 'max-w-[880px]',
} as const

/** @riviere-role ui-design-system-primitive */
export function Modal({
  size = 'narrow',
  open,
  onOpenChange,
  title,
  description,
  children,
}: Readonly<ModalProps>): ReactElement {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[var(--cad-navy)]/45" />
        <Dialog.Content
          className={`fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100%-48px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-cad bg-white p-6 shadow-[var(--cad-shadow-raised)] focus:outline-none ${SIZE_CLASSES[size]}`}
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Dialog.Title className="font-head text-section font-bold text-[var(--cad-ink)]">
                {title}
              </Dialog.Title>
              {description === undefined ? null : (
                <Dialog.Description className="mt-1 text-pretty text-body text-[var(--cad-ink-2)]">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close
              aria-label="Close"
              className="-mt-1 -mr-1 grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-cad text-[var(--cad-ink-2)] hover:bg-[var(--cad-neutral-tint)] hover:text-[var(--cad-ink)]"
            >
              <X size={18} aria-hidden="true" />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
