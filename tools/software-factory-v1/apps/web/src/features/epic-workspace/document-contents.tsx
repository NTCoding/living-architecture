import { ChevronDown, ChevronUp } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { Button } from '../../design-system/primitives'
import type { DocumentHeading } from './document-outline'

const LEVEL_INDENT = 16

/** A shorter document fits on the screen, so a list of its sections helps nobody. */
const FEWEST_HEADINGS = 3

/** @riviere-role ui-component */
export interface DocumentContentsProps {
  readonly headings: readonly DocumentHeading[]
  readonly onRevealHeading: (headingIndex: number) => void
  readonly children: ReactElement
}

/**
 * The sections of a document, closed until the person wants to jump to one.
 * @riviere-role ui-component
 */
export function DocumentContents({
  headings,
  onRevealHeading,
  children,
}: Readonly<DocumentContentsProps>): ReactElement {
  const [open, setOpen] = useState(false)
  if (headings.length < FEWEST_HEADINGS) {
    return children
  }
  const topLevel = Math.min(...headings.map((heading) => heading.level))
  const Chevron = open ? ChevronUp : ChevronDown
  return (
    <>
      <Button
        size="sm"
        aria-expanded={open}
        aria-controls="document-contents"
        onClick={() => {
          setOpen(!open)
        }}
      >
        Contents
        <Chevron size={16} aria-hidden="true" />
      </Button>
      {children}
      {open ? (
        <nav
          id="document-contents"
          aria-label="Contents of the document"
          className="mt-1 flex basis-full flex-col items-start border-t border-[var(--cad-navy-border)] pt-3"
        >
          {headings.map((heading, headingIndex) => (
            <button
              key={`${String(headingIndex)}-${heading.title}`}
              type="button"
              onClick={() => {
                setOpen(false)
                onRevealHeading(headingIndex)
              }}
              style={{ paddingLeft: `${String((heading.level - topLevel) * LEVEL_INDENT)}px` }}
              className="cursor-pointer py-1 text-left text-body text-white hover:underline"
            >
              {heading.title}
            </button>
          ))}
        </nav>
      ) : null}
    </>
  )
}
