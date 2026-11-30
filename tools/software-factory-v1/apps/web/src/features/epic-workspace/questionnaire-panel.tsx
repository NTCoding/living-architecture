import type {
  PlanningQuestion,
  PlanningStageQuestions,
} from '@software-factory/planning-published-language'
import { useState, type ReactElement } from 'react'
import { Button, WorkingIndicator } from '../../design-system/primitives'

function countLabel(questions: readonly PlanningQuestion[]): string {
  const answered = questions.filter((question) => question.answer !== undefined).length
  return `${String(questions.length)} questions · ${String(answered)} answered · answer them in any order`
}

function answerDraft(question: PlanningQuestion): string {
  if (question.answer === undefined) {
    return ''
  }
  return question.answer
}

function AnswerField({
  draft,
  placeholder,
  busy,
  onChange,
}: Readonly<{
  readonly draft: string
  readonly placeholder: string
  readonly busy: boolean
  readonly onChange: (value: string) => void
}>): ReactElement {
  return (
    <textarea
      aria-label={placeholder}
      value={draft}
      disabled={busy}
      placeholder={placeholder}
      onChange={(event) => {
        onChange(event.target.value)
      }}
      className="w-full resize-y rounded-cad border border-[var(--cad-line)] bg-white px-3 py-2.5 text-[12.5px] leading-relaxed text-[var(--cad-ink)] outline-none focus:border-[var(--cad-blue)]"
      rows={3}
    />
  )
}

function renderQuestionActions(input: {
  readonly question: PlanningQuestion
  readonly answered: boolean
  readonly editing: boolean
  readonly busy: boolean
  readonly onEdit: () => void
  readonly onCancel: () => void
  readonly onSave: () => void
  readonly onClear: () => void
}): ReactElement {
  if (input.editing) {
    return (
      <>
        <Button variant="secondary" size="sm" disabled={input.busy} onClick={input.onCancel}>
          Cancel
        </Button>
        <Button variant="primary" size="sm" disabled={input.busy} onClick={input.onSave}>
          Save answer
        </Button>
      </>
    )
  }
  if (input.answered) {
    return (
      <>
        <button
          type="button"
          disabled={input.busy}
          onClick={input.onEdit}
          className="cursor-pointer font-mono text-[10px] tracking-wider text-[var(--cad-blue)] uppercase disabled:cursor-not-allowed disabled:opacity-50"
        >
          Edit answer
        </button>
        <button
          type="button"
          disabled={input.busy}
          onClick={input.onClear}
          className="cursor-pointer font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase disabled:cursor-not-allowed disabled:opacity-50"
        >
          Clear
        </button>
      </>
    )
  }
  return (
    <Button variant="primary" size="sm" disabled={input.busy} onClick={input.onEdit}>
      Answer
    </Button>
  )
}

/** @riviere-role ui-component */
export interface QuestionnairePanelProps {
  readonly questions: PlanningStageQuestions
  readonly busy: boolean
  readonly onAnswer: (questionId: string, answer: string) => Promise<void>
  readonly onClear: (questionId: string) => Promise<void>
}

/** @riviere-role ui-component */
export function QuestionnairePanel({
  questions,
  busy,
  onAnswer,
  onClear,
}: Readonly<QuestionnairePanelProps>): ReactElement {
  const [editingId, setEditingId] = useState<string | undefined>(undefined)
  const [draft, setDraft] = useState('')
  const allAnswered = questions.questions.every((question) => question.answer !== undefined)

  function startEditing(question: PlanningQuestion): void {
    setEditingId(question.id)
    setDraft(answerDraft(question))
  }

  async function submit(questionId: string): Promise<void> {
    const answer = draft.trim()
    if (answer.length === 0) {
      return
    }
    await onAnswer(questionId, answer)
    setEditingId(undefined)
    setDraft('')
  }

  if (allAnswered && editingId === undefined) {
    return (
      <section className="rounded-cad border border-[var(--cad-blue)]/40 bg-[var(--cad-blue)]/6 p-3">
        <div className="flex items-center gap-2">
          <WorkingIndicator label="THE AGENT IS WORKING" />
        </div>
        <p className="m-0 mt-1.5 text-[12.5px] text-[var(--cad-ink)]">
          {`${String(questions.questions.length)} questions answered · the agent is writing the first version`}
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          {questions.questions.map((question) => (
            <Button
              key={question.id}
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => {
                startEditing(question)
              }}
            >
              {`Edit answer to: ${question.question}`}
            </Button>
          ))}
        </div>
      </section>
    )
  }

  return (
    <div>
      <p className="m-0 mb-6 font-mono text-[10px] tracking-wider text-[var(--cad-ink-3)] uppercase">
        {countLabel(questions.questions)}
      </p>
      {questions.questions.map((question) => {
        const answered = question.answer !== undefined
        const editing = editingId === question.id
        return (
          <section
            key={question.id}
            className="mb-7 border-b border-[var(--cad-line-soft)] pb-3 last:mb-0 last:border-b-0"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="m-0 text-[13px] font-semibold text-[var(--cad-ink)]">
                {question.question}
              </h3>
              <span className="font-mono text-[9.5px] text-[var(--cad-ink-3)]">
                {answered ? 'ANSWERED' : 'NOT ANSWERED'}
              </span>
            </div>
            {question.why === undefined ? null : (
              <p className="m-0 mb-2 text-[11.5px] text-[var(--cad-ink-2)]">{question.why}</p>
            )}
            {editing ? (
              <AnswerField
                draft={draft}
                placeholder="Your answer"
                busy={busy}
                onChange={setDraft}
              />
            ) : (
              <div
                className={`rounded-cad border border-[var(--cad-line)] bg-white px-3 py-2.5 text-[12.5px] leading-relaxed ${
                  answered ? 'text-[var(--cad-ink)]' : 'text-[var(--cad-ink-3)]'
                }`}
              >
                {question.answer ?? 'Your answer'}
              </div>
            )}
            <div className="mt-2 flex items-center justify-end gap-3">
              {renderQuestionActions({
                question,
                answered,
                editing,
                busy,
                onEdit: () => {
                  startEditing(question)
                },
                onCancel: () => {
                  setEditingId(undefined)
                  setDraft('')
                },
                onSave: () => {
                  void submit(question.id)
                },
                onClear: () => {
                  void onClear(question.id)
                },
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}
