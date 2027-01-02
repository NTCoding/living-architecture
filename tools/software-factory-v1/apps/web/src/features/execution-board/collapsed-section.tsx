import { ChevronDown } from 'lucide-react'
import { useState, type ReactElement, type ReactNode } from 'react'
import { GlassPanel } from '../../design-system/primitives'

/** @riviere-role ui-component */
export interface ToggleProps {
  readonly open: boolean
  readonly onToggle: () => void
  readonly children: ReactNode
}

/**
 * The line that opens and closes what is under it.
 * @riviere-role ui-component
 */
export function Toggle({ open, onToggle, children }: Readonly<ToggleProps>): ReactElement {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="flex w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-left"
    >
      <ChevronDown
        size={18}
        aria-hidden="true"
        className={`shrink-0 text-[var(--cad-ink-2)] ${open ? '' : '-rotate-90'}`}
      />
      {children}
    </button>
  )
}

/** @riviere-role ui-component */
export interface CollapsedSectionProps {
  readonly title: string
  readonly status?: ReactNode
  readonly children: ReactNode
}

/**
 * A section of the page that starts collapsed. What is in it loads when the person opens it.
 * @riviere-role ui-component
 */
export function CollapsedSection({
  title,
  status,
  children,
}: Readonly<CollapsedSectionProps>): ReactElement {
  const [open, setOpen] = useState(false)
  return (
    <GlassPanel elevated>
      <section aria-label={title}>
        <h2>
          <Toggle
            open={open}
            onToggle={() => {
              setOpen(!open)
            }}
          >
            <span className="font-head text-[16px] font-bold text-[var(--cad-ink)]">{title}</span>
            {status}
          </Toggle>
        </h2>
        {open ? <div className="mt-3">{children}</div> : null}
      </section>
    </GlassPanel>
  )
}
