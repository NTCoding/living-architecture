import type { ReactElement } from 'react'
import { Link } from 'react-router-dom'

/** @riviere-role ui-component */
export interface MockupChromeLink {
  readonly value: string
  readonly label: string
}

/**
 * @riviere-role ui-component
 * @riviere-role-justification This is the frame around a mockup rather than part of the product, so it is deliberately styled to look like tooling and never like a screen.
 */
export function MockupChrome({
  path,
  paramName,
  links,
  activeValue,
}: Readonly<{
  readonly path: string
  readonly paramName: string
  readonly links: readonly MockupChromeLink[]
  readonly activeValue: string
}>): ReactElement {
  return (
    <div className="rounded-cad border border-dashed border-[var(--cad-crimson)]/60 bg-[var(--cad-crimson)]/5 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[9.5px] font-semibold tracking-wider text-[var(--cad-crimson)] uppercase">
          Mockup controls · not part of the product
        </span>
        <span className="font-mono text-[9.5px] text-[var(--cad-crimson)]">
          Everything above this line is scaffolding. Everything below is the screen.
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        {links.map((link) => (
          <Link
            key={link.value}
            to={`${path}?${paramName}=${link.value}`}
            className={`rounded-cad border px-2 py-1 font-mono text-[10px] no-underline ${
              link.value === activeValue
                ? 'border-[var(--cad-crimson)] bg-[var(--cad-crimson)] font-semibold text-white'
                : 'border-[var(--cad-crimson)]/40 bg-white text-[var(--cad-crimson)] hover:border-[var(--cad-crimson)]'
            }`}
          >
            {link.label}
          </Link>
        ))}
      </div>
      <p className="m-0 mt-1.5 font-mono text-[9.5px] text-[var(--cad-ink-3)]">
        The content below is dummy data. No answer on it was written by you.
      </p>
    </div>
  )
}
