import type {
  PlanningQuestion,
  PlanningQuestionAnswer,
} from '@software-factory/planning-published-language'
import { useState, type ReactElement } from 'react'
import { Button, DocumentSheet, TextArea } from '../../design-system/primitives'
import { QuestionDocuments } from './question-documents'
import { questionnaireNote, type QuestionnaireView } from './questionnaire-view'

const MINIMUM_ANSWER_ROWS = 4
const ANSWER_LINE_LENGTH = 62

type AnswerDrafts = Readonly<Record<string, string>>

function answerRows(draft: string): number {
  return Math.max(MINIMUM_ANSWER_ROWS, Math.ceil(draft.length / ANSWER_LINE_LENGTH) + 1)
}

function draftOf(drafts: AnswerDrafts, questionId: string): string {
  return drafts[questionId] ?? ''
}

function QuestionField({
  number,
  question,
  draft,
  busy,
  onChange,
}: Readonly<{
  /** Undefined when it is the only question. */
  readonly number: number | undefined
  readonly question: PlanningQuestion
  readonly draft: string
  readonly busy: boolean
  readonly onChange: (value: string) => void
}>): ReactElement {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="font-head text-heading leading-snug font-bold text-[var(--cad-ink)]">
          {number === undefined ? question.question : `${String(number)}. ${question.question}`}
        </h3>
        {question.why === undefined ? null : (
          <p className="mt-1 text-body text-[var(--cad-ink-2)]">{question.why}</p>
        )}
      </div>
      {question.documents === undefined ? null : (
        <QuestionDocuments documents={question.documents} />
      )}
      <TextArea
        aria-label={question.question}
        value={draft}
        rows={answerRows(draft)}
        disabled={busy}
        placeholder="Your answer"
        onChange={(event) => {
          onChange(event.target.value)
        }}
      />
    </section>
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
  const [drafts, setDrafts] = useState<AnswerDrafts>({})
  const openQuestions = questionnaire.currentRound.questions.filter(
    (question) => question.answer === undefined,
  )
  const answeredCount = openQuestions.filter(
    (question) => draftOf(drafts, question.id).trim().length > 0,
  ).length

  const isOnlyQuestion = openQuestions.length === 1

  async function sendAnswers(): Promise<void> {
    try {
      await onSendAnswers(
        openQuestions.map((question) => ({
          questionId: question.id,
          answer: draftOf(drafts, question.id).trim(),
        })),
      )
    } catch {
      return
    }
    setDrafts({})
  }

  return (
    <DocumentSheet
      title={questionnaire.stageLabel}
      note={questionnaireNote({
        questionCount: openQuestions.length,
        needsAnotherRound: questionnaire.needsAnotherRound,
      })}
    >
      <div className="space-y-9">
        {openQuestions.map((question, index) => (
          <QuestionField
            key={question.id}
            number={isOnlyQuestion ? undefined : index + 1}
            question={question}
            draft={draftOf(drafts, question.id)}
            busy={busy}
            onChange={(value) => {
              setDrafts((current) => ({ ...current, [question.id]: value }))
            }}
          />
        ))}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--cad-line)] pt-5">
          <p className="text-body text-[var(--cad-ink-2)]">
            {isOnlyQuestion
              ? null
              : `${String(answeredCount)} of ${String(openQuestions.length)} answered`}
          </p>
          <Button
            variant="primary"
            disabled={busy || answeredCount < openQuestions.length}
            onClick={() => {
              void sendAnswers()
            }}
          >
            {isOnlyQuestion ? 'Send the answer' : 'Send the answers'}
          </Button>
        </div>
      </div>
    </DocumentSheet>
  )
}
