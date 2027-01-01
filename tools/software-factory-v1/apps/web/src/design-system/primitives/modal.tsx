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
  narrow: 'max-w-[480px]',
  wide: 'max-h-[88vh] max-w-[1040px] overflow-y-auto',
} as const

/** An open list in the modal marks itself, so Escape closes only the list. */
function isHandledInside(event: KeyboardEvent): boolean {
  return event.target instanceof Element && event.target.closest('[data-owns-escape]') !== null
}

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
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/35 backdrop-blur-xs" />
        <Dialog.Content
          onEscapeKeyDown={(event) => {
            if (isHandledInside(event)) {
              event.preventDefault()
            }
          }}
          className={`fixed top-1/2 left-1/2 z-50 w-full -translate-x-1/2 -translate-y-1/2 rounded-cad border border-[var(--cad-line)] bg-white p-5 shadow-xl focus:outline-none ${SIZE_CLASSES[size]}`}
        >
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-head text-[17px] font-bold text-[var(--cad-ink)]">
                {title}
              </Dialog.Title>
              {description === undefined ? null : (
                <Dialog.Description className="mt-1 text-[12.5px] text-[var(--cad-ink)]">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close
              aria-label="Close modal"
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue-ink)]"
            >
              <X size={14} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
