import { useState, type ReactElement } from 'react'
import { Button } from '../../design-system/primitives'
import {
  DraftModeSwitch,
  TypographySpecStrip,
  type ReadingOptionProps,
} from './reading-cad-spec-strip'
import { AgentSyncControl, type AgentSyncState } from './reading-cad-sync-control'

/** @riviere-role ui-component */
export function LiquidBlocksReading({
  viewMode,
  content,
  specTokens,
  initialSyncState,
}: Readonly<ReadingOptionProps>): ReactElement {
  const [answers, setAnswers] = useState<Readonly<Record<string, string>>>(() =>
    Object.fromEntries(content.questions.map((item) => [item.id, item.initialAnswer])),
  )
  const [draftBody, setDraftBody] = useState(
    `${content.draft.sectionTwoEditableBody} ${content.draft.sectionTwoCodeToken}.`,
  )
  const [editingDraft, setEditingDraft] = useState(false)
  const [syncState, setSyncState] = useState<AgentSyncState>(initialSyncState)

  const showQuestions = viewMode === 'both' || viewMode === 'questions'
  const showDraft = viewMode === 'both' || viewMode === 'draft'

  return (
    <div data-reading-surface="liquid-blocks" className="space-y-3">
      <div className="cad-read-blocks-mat p-5">
        <div className="cad-type-o4-measure mx-auto space-y-3.5">
          {showQuestions ? (
            <section aria-label="Agent follow-up questions" className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase">
                  Agent follow-ups · Modular glass slabs
                </span>
                <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                  Round 2 · 2 questions
                </span>
              </div>

              {content.questions.map((item) => {
                const value = answers[item.id] ?? ''
                return (
                  <div
                    key={item.id}
                    className={`cad-read-block-card overflow-hidden ${
                      value.length > 0 ? 'cad-read-block-card-active' : ''
                    }`}
                  >
                    <div className="cad-read-block-prompt-cap px-4 py-2.5">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] uppercase">
                        <span className="font-semibold text-[var(--cad-blue-ink)]">
                          {`Agent · ${item.code}`}
                        </span>
                        <span className="text-[var(--cad-ink-2)]">{item.context}</span>
                      </div>
                      <p className="cad-type-o4-q m-0 mt-1 text-[var(--cad-ink)]">{item.prompt}</p>
                    </div>
                    <div className="px-4 py-3">
                      <textarea
                        aria-label={`Answer ${item.code}`}
                        value={value}
                        rows={value.length > 0 ? 3 : 2}
                        placeholder={item.placeholder}
                        onChange={(event) => {
                          const nextValue = event.target.value
                          setAnswers((current) => ({ ...current, [item.id]: nextValue }))
                          setSyncState('desynced')
                        }}
                        className="cad-read-textarea-reset cad-type-o4-answer"
                      />
                    </div>
                  </div>
                )
              })}

              <div className="flex justify-end">
                <Button variant="primary" size="sm">
                  Send answers
                </Button>
              </div>
            </section>
          ) : null}

          {showDraft ? (
            <article aria-label="Problem definition draft" className="space-y-3">
              <header className="cad-read-block-card px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase">
                    {content.draft.eyebrow}
                  </div>
                  <div className="flex items-center gap-2">
                    <AgentSyncControl
                      state={syncState}
                      onNotify={() => {
                        setSyncState('notified')
                      }}
                    />
                    <DraftModeSwitch
                      editing={editingDraft}
                      onToggle={() => {
                        setEditingDraft((open) => !open)
                      }}
                    />
                  </div>
                </div>
                <h3 className="cad-type-o4-h1 m-0 mt-1.5 text-[var(--cad-ink)]">
                  {content.draft.title}
                </h3>
                <p className="m-0 mt-1 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                  {content.draft.subtitle}
                </p>
              </header>

              <section className="cad-read-block-card px-5 py-4">
                <h4 className="cad-type-o4-h2 m-0 mb-2 text-[var(--cad-ink)]">
                  {content.draft.sectionOneHeading}
                </h4>
                <p className="cad-type-o4-body m-0 text-[var(--cad-ink)]">
                  <span className="cad-read-inline-quote">
                    {content.draft.sectionOneHighlight}
                  </span>
                  {content.draft.sectionOneRest}
                </p>
              </section>

              <section
                className={`cad-read-block-card px-5 py-4 ${
                  editingDraft ? 'cad-read-block-card-active' : ''
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <h4 className="cad-type-o4-h2 m-0 text-[var(--cad-ink)]">
                    {content.draft.sectionTwoHeading}
                  </h4>
                  <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-blue-ink)] uppercase">
                    {editingDraft ? 'Active block' : 'Editable'}
                  </span>
                </div>
                <h5 className="cad-type-o4-h3 m-0 mb-2 text-[var(--cad-ink)]">
                  {content.draft.sectionTwoSubheading}
                </h5>
                {editingDraft ? (
                  <textarea
                    aria-label="Edit draft section two"
                    value={draftBody}
                    rows={4}
                    onChange={(event) => {
                      setDraftBody(event.target.value)
                      setSyncState('desynced')
                    }}
                    className="cad-read-textarea-reset cad-type-o4-body"
                  />
                ) : (
                  <p className="cad-type-o4-body m-0 text-[var(--cad-ink)]">
                    {content.draft.sectionTwoEditableBody}{' '}
                    <code className="cad-read-code cad-type-o4-code">
                      {content.draft.sectionTwoCodeToken}
                    </code>
                    .
                  </p>
                )}
              </section>

              <section className="cad-read-block-card px-5 py-4">
                <h4 className="cad-type-o4-h2 m-0 mb-2 text-[var(--cad-ink)]">
                  {content.draft.sectionThreeHeading}
                </h4>
                <ul className="cad-type-o4-body m-0 space-y-1.5 pl-5 text-[var(--cad-ink)]">
                  {content.draft.sectionThreeBullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              </section>
            </article>
          ) : null}
        </div>
      </div>

      <TypographySpecStrip tokens={specTokens} />
    </div>
  )
}
