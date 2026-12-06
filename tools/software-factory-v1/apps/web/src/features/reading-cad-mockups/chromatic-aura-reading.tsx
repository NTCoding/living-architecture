import { useState, type ReactElement } from 'react'
import { Button } from '../../design-system/primitives'
import {
  DraftModeSwitch,
  TypographySpecStrip,
  type ReadingOptionProps,
} from './reading-cad-spec-strip'
import { AgentSyncControl, type AgentSyncState } from './reading-cad-sync-control'

function DatumRow({
  datum,
  active = false,
  children,
}: Readonly<{
  readonly datum: string
  readonly active?: boolean | undefined
  readonly children: ReactElement
}>): ReactElement {
  return (
    <div
      className={`cad-read-aura-row grid grid-cols-[44px_minmax(0,1fr)] gap-3 px-2 py-3 ${
        active ? 'cad-read-aura-row-active' : ''
      }`}
    >
      <span
        className={`pt-0.5 font-mono text-[10.5px] font-semibold tracking-wider uppercase ${
          active ? 'text-[var(--cad-blue-ink)]' : 'text-[var(--cad-ink-2)]'
        }`}
      >
        {datum}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

/** @riviere-role ui-component */
export function ChromaticAuraReading({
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
    <div data-reading-surface="chromatic-aura" className="space-y-3">
      <div className="cad-read-aura-wrap">
        <div className="cad-read-aura-sheet px-7 py-6">
          <div className="cad-type-o2-measure mx-auto space-y-6">
            {showQuestions ? (
              <section aria-label="Agent follow-up questions">
                <div className="mb-3 flex items-center justify-between gap-3 px-2">
                  <span className="font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-blue-ink)] uppercase">
                    Agent follow-ups · Swiss datum margin
                  </span>
                  <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                    Round 2 · 2 open
                  </span>
                </div>

                <div>
                  {content.questions.map((item) => {
                    const value = answers[item.id] ?? ''
                    return (
                      <DatumRow key={item.id} datum={item.code} active={value.length > 0}>
                        <div className="space-y-2">
                          <div className="font-mono text-[10.5px] text-[var(--cad-ink-2)] uppercase">
                            {`Agent prompt · ${item.context}`}
                          </div>
                          <p className="cad-type-o2-q m-0 text-[var(--cad-ink)]">{item.prompt}</p>
                          <div className="cad-read-aura-input px-3 py-2">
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
                              className="cad-read-textarea-reset cad-type-o2-answer"
                            />
                          </div>
                        </div>
                      </DatumRow>
                    )
                  })}
                </div>

                <div className="mt-3 flex justify-end px-2">
                  <Button variant="primary" size="sm">
                    Send answers
                  </Button>
                </div>
              </section>
            ) : null}

            {showDraft ? (
              <article aria-label="Problem definition draft">
                <div className="mb-4 px-2">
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
                  <h3 className="cad-type-o2-h1 m-0 mt-1.5 text-[var(--cad-ink)]">
                    {content.draft.title}
                  </h3>
                  <p className="m-0 mt-1 font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                    {content.draft.subtitle}
                  </p>
                </div>

                <DatumRow datum="§01">
                  <div>
                    <h4 className="cad-type-o2-h2 m-0 mb-1.5 text-[var(--cad-ink)]">
                      {content.draft.sectionOneHeading}
                    </h4>
                    <p className="cad-type-o2-body m-0 text-[var(--cad-ink)]">
                      <span className="cad-read-inline-quote">
                        {content.draft.sectionOneHighlight}
                      </span>
                      {content.draft.sectionOneRest}
                    </p>
                  </div>
                </DatumRow>

                <DatumRow datum="§02" active={editingDraft}>
                  <div>
                    <h4 className="cad-type-o2-h2 m-0 mb-1 text-[var(--cad-ink)]">
                      {content.draft.sectionTwoHeading}
                    </h4>
                    <h5 className="cad-type-o2-h3 m-0 mb-2 text-[var(--cad-ink)]">
                      {content.draft.sectionTwoSubheading}
                    </h5>
                    {editingDraft ? (
                      <div className="cad-read-aura-input px-3 py-2">
                        <textarea
                          aria-label="Edit draft section two"
                          value={draftBody}
                          rows={4}
                          onChange={(event) => {
                            setDraftBody(event.target.value)
                            setSyncState('desynced')
                          }}
                          className="cad-read-textarea-reset cad-type-o2-body"
                        />
                      </div>
                    ) : (
                      <p className="cad-type-o2-body m-0 text-[var(--cad-ink)]">
                        {content.draft.sectionTwoEditableBody}{' '}
                        <code className="cad-read-code cad-type-o2-code">
                          {content.draft.sectionTwoCodeToken}
                        </code>
                        .
                      </p>
                    )}
                  </div>
                </DatumRow>

                <DatumRow datum="§03">
                  <div>
                    <h4 className="cad-type-o2-h2 m-0 mb-1.5 text-[var(--cad-ink)]">
                      {content.draft.sectionThreeHeading}
                    </h4>
                    <ul className="cad-type-o2-body m-0 space-y-1 pl-5 text-[var(--cad-ink)]">
                      {content.draft.sectionThreeBullets.map((bullet) => (
                        <li key={bullet}>{bullet}</li>
                      ))}
                    </ul>
                  </div>
                </DatumRow>
              </article>
            ) : null}
          </div>
        </div>
      </div>

      <TypographySpecStrip tokens={specTokens} />
    </div>
  )
}
