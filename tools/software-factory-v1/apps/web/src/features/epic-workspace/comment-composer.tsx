import type { KeyboardEvent, ReactElement } from 'react'

/** @riviere-role ui-component */
export interface CommentComposerProps {
  readonly label: string
  readonly value: string
  readonly placeholder: string
  readonly onSubmit: () => void
  readonly onValueChange: (value: string) => void
}

function submitsOnKey(event: KeyboardEvent<HTMLTextAreaElement>): boolean {
  return event.key === 'Enter' && (event.altKey || event.metaKey || event.ctrlKey)
}

/** @riviere-role ui-component */
export function CommentComposer({
  label,
  value,
  placeholder,
  onSubmit,
  onValueChange,
}: Readonly<CommentComposerProps>): ReactElement {
  return (
    <textarea
      aria-label={label}
      value={value}
      rows={2}
      placeholder={placeholder}
      onChange={(event) => {
        onValueChange(event.target.value)
      }}
      onKeyDown={(event) => {
        if (!submitsOnKey(event)) {
          return
        }
        event.preventDefault()
        onSubmit()
      }}
      className="cad-comment-composer block w-full rounded-cad border border-[var(--cad-line)] bg-white px-3 py-2 text-body text-[var(--cad-ink)] placeholder:text-[var(--cad-ink-2)] focus:border-[var(--cad-blue)]"
    />
  )
}
