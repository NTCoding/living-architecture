import { ChevronDown } from 'lucide-react'
import type {
  InputHTMLAttributes,
  ReactElement,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'

const CONTROL_CLASSES =
  'w-full rounded-cad border border-[var(--cad-line)] bg-white px-3 text-body text-[var(--cad-ink)] placeholder:text-[var(--cad-ink-2)] focus:border-[var(--cad-blue)]'

/** @riviere-role ui-design-system-primitive */
export interface FormFieldProps {
  readonly id: string
  readonly label: string
  /** What the person needs to know to fill in the field. */
  readonly hint?: string | undefined
  readonly children: ReactNode
}

/** @riviere-role ui-design-system-primitive */
export function FormField({ id, label, hint, children }: Readonly<FormFieldProps>): ReactElement {
  return (
    <div>
      <label htmlFor={id} className="block text-body font-semibold text-[var(--cad-ink)]">
        {label}
      </label>
      {hint === undefined ? null : (
        <p id={`${id}-hint`} className="text-small text-[var(--cad-ink-2)]">
          {hint}
        </p>
      )}
      <div className="mt-1.5">{children}</div>
    </div>
  )
}

/** @riviere-role ui-design-system-primitive */
export function TextInput(
  props: Readonly<Omit<InputHTMLAttributes<HTMLInputElement>, 'className'>>,
): ReactElement {
  return <input {...props} className={`h-10 ${CONTROL_CLASSES}`} />
}

/** @riviere-role ui-design-system-primitive */
export function TextArea(
  props: Readonly<Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'>>,
): ReactElement {
  return <textarea {...props} className={`py-2 ${CONTROL_CLASSES}`} />
}

/** @riviere-role ui-design-system-primitive */
export function SelectInput(
  props: Readonly<Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'>>,
): ReactElement {
  return (
    <span className="relative inline-flex">
      <select
        {...props}
        className="h-9 max-w-[280px] min-w-48 cursor-pointer appearance-none truncate rounded-cad border border-[var(--cad-line)] bg-white pr-9 pl-3 text-body text-[var(--cad-ink)] hover:border-[var(--cad-blue)]"
      />
      <ChevronDown
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[var(--cad-ink-2)]"
      />
    </span>
  )
}
