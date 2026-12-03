import type { ReactElement } from 'react'
import type { AgentSyncState } from './reading-cad-sync-control'

/** @riviere-role ui-component */
export type ReadingViewMode = 'both' | 'draft' | 'questions'

/** @riviere-role ui-component */
export interface TypographyTokenSpec {
  readonly role: string
  readonly spec: string
}

/** @riviere-role ui-component */
export interface AgentQuestionItem {
  readonly id: string
  readonly code: string
  readonly context: string
  readonly prompt: string
  readonly initialAnswer: string
  readonly placeholder: string
}

/** @riviere-role ui-component */
export interface DraftDocumentContent {
  readonly eyebrow: string
  readonly title: string
  readonly subtitle: string
  readonly sectionOneHeading: string
  readonly sectionOneHighlight: string
  readonly sectionOneRest: string
  readonly sectionTwoHeading: string
  readonly sectionTwoSubheading: string
  readonly sectionTwoEditableBody: string
  readonly sectionTwoCodeToken: string
  readonly sectionThreeHeading: string
  readonly sectionThreeBullets: readonly string[]
}

/** @riviere-role ui-component */
export interface ReadingMockupContent {
  readonly draft: DraftDocumentContent
  readonly questions: readonly AgentQuestionItem[]
}

/** @riviere-role ui-component */
export interface ReadingOptionProps {
  readonly viewMode: ReadingViewMode
  readonly content: ReadingMockupContent
  readonly specTokens: readonly TypographyTokenSpec[]
  readonly initialSyncState: AgentSyncState
}

/** @riviere-role ui-component */
export function TypographySpecStrip({
  tokens,
}: Readonly<{ readonly tokens: readonly TypographyTokenSpec[] }>): ReactElement {
  return (
    <dl
      aria-label="Typography scale specification"
      className="cad-read-spec-strip m-0 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 py-2"
    >
      {tokens.map((item) => (
        <div key={item.role} className="flex items-baseline gap-1.5">
          <dt className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase">
            {item.role}
          </dt>
          <dd className="m-0 font-mono text-[10.5px] text-[var(--cad-ink)]">{item.spec}</dd>
        </div>
      ))}
    </dl>
  )
}

/** @riviere-role ui-component */
export function DraftModeSwitch({
  editing,
  onToggle,
  dark = false,
}: Readonly<{
  readonly editing: boolean
  readonly onToggle: () => void
  readonly dark?: boolean | undefined
}>): ReactElement {
  const buttonClass = dark
    ? 'border-[var(--cad-navy-border)] bg-[var(--cad-navy-elevated)] text-[var(--cad-navy-ink)] hover:border-[var(--cad-navy-blue-ink)]'
    : 'border-[var(--cad-line)] bg-white text-[var(--cad-ink)] hover:border-[var(--cad-blue)]'

  return (
    <button
      type="button"
      aria-pressed={editing}
      onClick={onToggle}
      className={`cursor-pointer rounded-cad border px-2.5 py-1 font-mono text-[10.5px] font-semibold tracking-wider uppercase ${buttonClass}`}
    >
      {editing ? 'Done editing' : 'Edit draft'}
    </button>
  )
}
