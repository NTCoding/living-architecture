import type { ReactElement } from 'react'
import { MarkdownText } from '../../design-system/primitives'
import type { AnswerField, AnswerValue } from './agent-answer'

/** @riviere-role ui-component */
export interface AgentAnswerFieldsProps {
  readonly fields: readonly AnswerField[]
}

function ShownValue({ value }: Readonly<{ readonly value: AnswerValue }>): ReactElement {
  switch (value.kind) {
    case 'text':
      return <MarkdownText markdown={value.text} />
    case 'nothing':
      return <p className="text-body text-[var(--cad-ink-2)]">None</p>
    case 'list':
      return (
        <ol className="m-0 list-none space-y-4 p-0">
          {value.items.map((item, index) => (
            <li
              key={`item-${String(index)}`}
              className="border-l-2 border-[var(--cad-line)] py-0.5 pl-4"
            >
              <ShownValue value={item} />
            </li>
          ))}
        </ol>
      )
    case 'fields':
      return <AgentAnswerFields fields={value.fields} />
  }
}

/**
 * An answer that is data, with a label for each of its parts.
 * @riviere-role ui-component
 */
export function AgentAnswerFields({ fields }: Readonly<AgentAnswerFieldsProps>): ReactElement {
  return (
    <dl className="m-0 space-y-2">
      {fields.map(({ key, label, value }) => (
        <div key={key} className="grid grid-cols-[120px_minmax(0,1fr)] gap-x-4">
          <dt className="pt-0.5 text-body font-medium text-[var(--cad-ink-2)]">{label}</dt>
          <dd className={`m-0 ${value.kind === 'list' ? 'col-span-full mt-2' : ''}`}>
            <ShownValue value={value} />
          </dd>
        </div>
      ))}
    </dl>
  )
}
