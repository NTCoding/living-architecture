import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'

/** @riviere-role ui-design-system-primitive */
export interface ModalProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly title: string
  readonly description?: string | undefined
  readonly children: ReactNode
}

/** @riviere-role ui-design-system-primitive */
export function Modal({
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
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-full max-w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-cad border border-[var(--cad-line)] bg-[var(--cad-paper-card)] p-5 shadow-xl focus:outline-none">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-[var(--cad-font-head)] text-[17px] font-bold text-[var(--cad-ink)]">
                {title}
              </Dialog.Title>
              {description === undefined ? null : (
                <Dialog.Description className="mt-1 text-[12.5px] text-[var(--cad-ink-2)]">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close
              aria-label="Close modal"
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-cad border border-[var(--cad-line)] bg-[var(--cad-glass-hi)] text-[var(--cad-ink-2)] hover:border-[var(--cad-blue)] hover:text-[var(--cad-blue)]"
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
