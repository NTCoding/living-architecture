import { useState, type ReactElement } from 'react'
import { Button } from '../../design-system/primitives'
import {
  DraftModeSwitch,
  TypographySpecStrip,
  type ReadingOptionProps,
} from './reading-cad-spec-strip'
import { AgentSyncControl, type AgentSyncState } from './reading-cad-sync-control'

/** @riviere-role ui-component */
export function NavyCrownReading({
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
    <div data-reading-surface="navy-crown" className="space-y-3">
      <div className="cad-read-crown-sheet">
        <header className="cad-read-crown-head px-8 py-6">
          <div className="cad-type-o3-measure mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="font-mono text-[11px] font-semibold tracking-wider text-[var(--cad-navy-blue-ink)] uppercase">
                {content.draft.eyebrow}
              </div>
              <div className="flex items-center gap-2">
                <AgentSyncControl
                  dark
                  state={syncState}
                  onNotify={() => {
                    setSyncState('notified')
                  }}
                />
                {showDraft ? (
                  <DraftModeSwitch
                    dark
                    editing={editingDraft}
                    onToggle={() => {
                      setEditingDraft((open) => !open)
                    }}
                  />
                ) : null}
              </div>
            </div>
            <h3 className="cad-type-o3-h1 m-0 mt-2 text-[var(--cad-navy-ink)]">
              {content.draft.title}
            </h3>
            <p className="m-0 mt-2 font-mono text-[11px] text-[var(--cad-navy-muted-hi)]">
              {content.draft.subtitle}
            </p>
          </div>
        </header>

        <div className="px-8 py-7">
          <div className="cad-type-o3-measure mx-auto space-y-8">
            {showQuestions ? (
              <section aria-label="Agent follow-up questions" className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase">
                    Follow-up questions from agent
                  </span>
                  <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">
                    Round 2 · reply inline
                  </span>
                </div>

                {content.questions.map((item) => {
                  const value = answers[item.id] ?? ''
                  return (
                    <div key={item.id} className="cad-read-crown-q-shell p-4">
                      <div className="flex items-center gap-2">
                        <span className="rounded-cad bg-[var(--cad-navy)] px-2 py-0.5 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-navy-ink)] uppercase">
                          {`Agent · ${item.code}`}
                        </span>
                        <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                          {item.context}
                        </span>
                      </div>
                      <p className="cad-type-o3-q m-0 mt-2.5 text-[var(--cad-ink)]">
                        {item.prompt}
                      </p>
                      <div className="cad-read-crown-answer mt-3 px-4 py-3">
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
                          className="cad-read-textarea-reset cad-type-o3-answer"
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

            {showQuestions && showDraft ? (
              <div className="border-t border-[var(--cad-line)]" />
            ) : null}

            {showDraft ? (
              <article aria-label="Problem definition draft" className="space-y-6">
                <section>
                  <h4 className="cad-type-o3-h2 m-0 mb-2 text-[var(--cad-ink)]">
                    {content.draft.sectionOneHeading}
                  </h4>
                  <p className="cad-type-o3-body m-0 text-[var(--cad-ink)]">
                    <span className="cad-read-inline-quote">
                      {content.draft.sectionOneHighlight}
                    </span>
                    {content.draft.sectionOneRest}
                  </p>
                </section>

                <section>
                  <h4 className="cad-type-o3-h2 m-0 mb-1.5 text-[var(--cad-ink)]">
                    {content.draft.sectionTwoHeading}
                  </h4>
                  <h5 className="cad-type-o3-h3 m-0 mb-2.5 text-[var(--cad-ink)]">
                    {content.draft.sectionTwoSubheading}
                  </h5>
                  {editingDraft ? (
                    <div className="cad-read-crown-answer px-4 py-3">
                      <textarea
                        aria-label="Edit draft section two"
                        value={draftBody}
                        rows={4}
                        onChange={(event) => {
                          setDraftBody(event.target.value)
                          setSyncState('desynced')
                        }}
                        className="cad-read-textarea-reset cad-type-o3-body"
                      />
                    </div>
                  ) : (
                    <p className="cad-type-o3-body m-0 text-[var(--cad-ink)]">
                      {content.draft.sectionTwoEditableBody}{' '}
                      <code className="cad-read-code cad-type-o3-code">
                        {content.draft.sectionTwoCodeToken}
                      </code>
                      .
                    </p>
                  )}
                </section>

                <section>
                  <h4 className="cad-type-o3-h2 m-0 mb-2 text-[var(--cad-ink)]">
                    {content.draft.sectionThreeHeading}
                  </h4>
                  <ul className="cad-type-o3-body m-0 space-y-2 pl-5 text-[var(--cad-ink)]">
                    {content.draft.sectionThreeBullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                </section>
              </article>
            ) : null}
          </div>
        </div>
      </div>

      <TypographySpecStrip tokens={specTokens} />
    </div>
  )
}
