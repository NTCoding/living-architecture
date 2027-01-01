import type {
  PlanningQuestion,
  PlanningQuestionAnswer,
  PlanningQuestionRound,
} from '@software-factory/planning-published-language'
import { useState, type ReactElement } from 'react'
import { Button } from '../../design-system/primitives'
import { QuestionDocuments } from './question-documents'
import { questionnaireHeadline, type QuestionnaireView } from './questionnaire-view'

const MINIMUM_ANSWER_ROWS = 4
const ANSWER_LINE_LENGTH = 62

function answerRows(draft: string): number {
  return Math.max(MINIMUM_ANSWER_ROWS, Math.ceil(draft.length / ANSWER_LINE_LENGTH) + 1)
}

function draftOf(drafts: Readonly<Record<string, string>>, questionId: string): string {
  return drafts[questionId] ?? ''
}

function hasSentAnswer(question: PlanningQuestion): boolean {
  return question.answer !== undefined
}

function isWaitingForAnswer(question: PlanningQuestion): boolean {
  return question.answer === undefined
}

function countLabel(
  questionnaire: QuestionnaireView,
  round: PlanningQuestionRound,
  drafts: Readonly<Record<string, string>>,
): string {
  const answeredCount = round.questions.filter(
    (question) => hasSentAnswer(question) || draftOf(drafts, question.id).trim().length > 0,
  ).length
  return questionnaireHeadline({
    round,
    answeredCount,
    needsAnotherRound: questionnaire.needsAnotherRound,
  })
}

function AnswerField({
  questionId,
  label,
  draft,
  busy,
  onChange,
}: Readonly<{
  readonly questionId: string
  readonly label: string
  readonly draft: string
  readonly busy: boolean
  readonly onChange: (questionId: string, value: string) => void
}>): ReactElement {
  return (
    <div className="cad-read-crown-answer mt-2 px-4 py-3">
      <textarea
        aria-label={label}
        value={draft}
        rows={answerRows(draft)}
        disabled={busy}
        placeholder="Your answer"
        onChange={(event) => {
          onChange(questionId, event.target.value)
        }}
        className="cad-read-textarea-reset cad-type-o3-answer min-h-[104px]"
      />
    </div>
  )
}

/** @riviere-role ui-component */
export interface QuestionnairePanelProps {
  readonly questionnaire: QuestionnaireView
  readonly busy: boolean
  readonly onSendAnswers: (answers: readonly PlanningQuestionAnswer[]) => Promise<void>
}

/** @riviere-role ui-component */
export function QuestionnairePanel({
  questionnaire,
  busy,
  onSendAnswers,
}: Readonly<QuestionnairePanelProps>): ReactElement {
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({})
  const round = questionnaire.currentRound
  const waitingForAnswer = round?.questions.filter(isWaitingForAnswer) ?? []
  const roundFilled = waitingForAnswer.every(
    (question) => draftOf(drafts, question.id).trim().length > 0,
  )

  function writeDraft(questionId: string, value: string): void {
    setDrafts((current) => ({ ...current, [questionId]: value }))
  }

  async function sendRound(current: PlanningQuestionRound): Promise<void> {
    const answers = current.questions.filter(isWaitingForAnswer).map((question) => ({
      questionId: question.id,
      answer: draftOf(drafts, question.id).trim(),
    }))
    try {
      await onSendAnswers(answers)
    } catch {
      return
    }
    setDrafts({})
  }

  const eyebrow = questionnaire.needsAnotherRound
    ? 'Follow-up questions from agent'
    : 'Stage interview · reply inline'

  return (
    <div className="cad-read-crown-sheet">
      <header className="cad-read-crown-head px-8 py-6">
        <div className="cad-prose-measure mx-auto">
          <div className="font-mono text-[11px] font-semibold tracking-wider text-[var(--cad-navy-blue-ink)] uppercase">
            {eyebrow}
          </div>
          <h2 className="cad-type-o3-h1 m-0 mt-2 text-[var(--cad-navy-ink)]">
            {questionnaire.stageLabel}
          </h2>
          {round === undefined ? null : (
            <p className="m-0 mt-2 font-mono text-[11px] text-[var(--cad-navy-muted-hi)]">
              {countLabel(questionnaire, round, drafts)}
            </p>
          )}
        </div>
      </header>

      {round === undefined ? null : (
        <div className="px-8 py-7">
          <div className="cad-prose-measure mx-auto space-y-7">
            {waitingForAnswer.map((question, index) => (
              <section key={question.id} className="cad-read-crown-q-shell p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-cad bg-[var(--cad-navy)] px-2 py-0.5 font-mono text-[10.5px] font-semibold tracking-wider text-[var(--cad-navy-ink)] uppercase">
                    {`Agent · Q${String(index + 1)}`}
                  </span>
                  {question.why === undefined ? null : (
                    <span className="font-mono text-[10.5px] text-[var(--cad-ink-2)]">
                      {question.why}
                    </span>
                  )}
                </div>
                <h3 className="cad-type-o3-q m-0 mt-2.5 text-[var(--cad-ink)]">
                  {question.question}
                </h3>
                {question.documents === undefined ? null : (
                  <QuestionDocuments documents={question.documents} />
                )}
                <AnswerField
                  questionId={question.id}
                  label={question.question}
                  draft={draftOf(drafts, question.id)}
                  busy={busy}
                  onChange={writeDraft}
                />
              </section>
            ))}
            <div className="flex items-center justify-end">
              <Button
                variant="primary"
                size="md"
                disabled={busy || !roundFilled}
                onClick={() => {
                  void sendRound(round)
                }}
              >
                Send the answers
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
