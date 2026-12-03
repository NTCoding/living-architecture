import { useState, type ReactElement } from 'react'
import { Button } from '../../design-system/primitives'
import {
  DraftModeSwitch,
  TypographySpecStrip,
  type ReadingOptionProps,
} from './reading-cad-spec-strip'
import { AgentSyncControl, type AgentSyncState } from './reading-cad-sync-control'

/** @riviere-role ui-component */
export function LuminousHaloReading({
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
    <div data-reading-surface="luminous-halo" className="space-y-3">
      <div className="cad-read-halo-sheet px-8 py-7">
        <div className="cad-type-o1-measure mx-auto space-y-8">
          {showQuestions ? (
            <section aria-label="Agent follow-up questions">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase">
                    Agent questions · Round 2
                  </span>
                  <p className="m-0 mt-0.5 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                    Round 1 locked (4 answers sent) · 2 follow-ups before revising draft
                  </p>
                </div>
                <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-teal-ink)] uppercase">
                  1 of 2 answered
                </span>
              </div>

              <div className="space-y-4">
                {content.questions.map((item) => {
                  const value = answers[item.id] ?? ''
                  return (
                    <div key={item.id} className="space-y-2">
                      <div className="cad-read-halo-prompt px-4 py-3">
                        <div className="flex items-center gap-2 font-mono text-[10.5px] tracking-wider uppercase">
                          <span className="font-semibold text-[var(--cad-blue-ink)]">
                            {`Agent · ${item.code}`}
                          </span>
                          <span className="text-[var(--cad-ink-2)]">{item.context}</span>
                        </div>
                        <p className="cad-type-o1-q m-0 mt-1 text-[var(--cad-ink)]">
                          {item.prompt}
                        </p>
                      </div>

                      <div
                        className={`cad-read-halo-editor px-4 py-3 ${
                          value.length > 0 ? 'cad-read-halo-editor-active' : ''
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
                          <span>Your answer</span>
                          <span>{value.length > 0 ? 'Editing' : 'Waiting for reply'}</span>
                        </div>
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
                          className="cad-read-textarea-reset cad-type-o1-answer"
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="mt-4 flex items-center justify-end gap-2">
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
            <article aria-label="Problem definition draft">
              <div className="mb-5">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="font-mono text-[11px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase">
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
                <h3 className="cad-type-o1-h1 m-0 mt-2 text-[var(--cad-ink)]">
                  {content.draft.title}
                </h3>
                <p className="m-0 mt-1.5 font-mono text-[11px] text-[var(--cad-ink-2)]">
                  {content.draft.subtitle}
                </p>
              </div>

              <div className="space-y-6">
                <section>
                  <h4 className="cad-type-o1-h2 m-0 mb-2 text-[var(--cad-ink)]">
                    {content.draft.sectionOneHeading}
                  </h4>
                  <p className="cad-type-o1-body m-0 text-[var(--cad-ink)]">
                    <span className="cad-read-inline-quote">
                      {content.draft.sectionOneHighlight}
                    </span>
                    {content.draft.sectionOneRest}
                  </p>
                </section>

                <section>
                  <h4 className="cad-type-o1-h2 m-0 mb-1.5 text-[var(--cad-ink)]">
                    {content.draft.sectionTwoHeading}
                  </h4>
                  <h5 className="cad-type-o1-h3 m-0 mb-2 text-[var(--cad-ink)]">
                    {content.draft.sectionTwoSubheading}
                  </h5>
                  {editingDraft ? (
                    <div className="cad-read-halo-editor cad-read-halo-editor-active px-4 py-3">
                      <textarea
                        aria-label="Edit draft section two"
                        value={draftBody}
                        rows={4}
                        onChange={(event) => {
                          setDraftBody(event.target.value)
                          setSyncState('desynced')
                        }}
                        className="cad-read-textarea-reset cad-type-o1-body"
                      />
                    </div>
                  ) : (
                    <p className="cad-type-o1-body m-0 text-[var(--cad-ink)]">
                      {content.draft.sectionTwoEditableBody}{' '}
                      <code className="cad-read-code cad-type-o1-code">
                        {content.draft.sectionTwoCodeToken}
                      </code>
                      .
                    </p>
                  )}
                </section>

                <section>
                  <h4 className="cad-type-o1-h2 m-0 mb-2 text-[var(--cad-ink)]">
                    {content.draft.sectionThreeHeading}
                  </h4>
                  <ul className="cad-type-o1-body m-0 space-y-1.5 pl-5 text-[var(--cad-ink)]">
                    {content.draft.sectionThreeBullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                </section>
              </div>
            </article>
          ) : null}
        </div>
      </div>

      <TypographySpecStrip tokens={specTokens} />
    </div>
  )
}
