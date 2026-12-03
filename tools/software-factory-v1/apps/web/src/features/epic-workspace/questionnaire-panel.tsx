import type {
  AgentFirstAttempt,
  AnsweredPlanningQuestionRound,
  PlanningQuestion,
  PlanningQuestionAnswer,
  PlanningQuestionRound,
} from '@software-factory/planning-published-language'
import { useState, type ReactElement } from 'react'
import { Button } from '../../design-system/primitives'
import { questionnaireHeadline, type QuestionnaireView } from './questionnaire-view'

// Four questions and the send have to fit one 1440x900 window without scrolling, so a fresh box is
// three lines tall and grows from there as the answer is typed.
const MINIMUM_ANSWER_ROWS = 3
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

function sentRoundLabel(round: AnsweredPlanningQuestionRound): string {
  const answerCount = round.questions.length
  return `Round ${String(round.ordinal)} · ${String(answerCount)} ${answerCount === 1 ? 'answer' : 'answers'} sent`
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
    <textarea
      aria-label={label}
      value={draft}
      rows={answerRows(draft)}
      disabled={busy}
      placeholder="Your answer"
      onChange={(event) => {
        onChange(questionId, event.target.value)
      }}
      className="w-full resize-none rounded-cad border border-[var(--cad-line)] bg-white px-3 py-2 text-[13px] leading-relaxed text-[var(--cad-ink)] outline-none focus:border-[var(--cad-blue)]"
    />
  )
}

function FirstAttempt({
  attempt,
}: Readonly<{ readonly attempt: AgentFirstAttempt }>): ReactElement {
  return (
    <section className="mb-3 rounded-cad border border-[var(--cad-line-soft)] bg-[var(--cad-glass-hi)] px-3 py-1.5">
      <p className="m-0 mb-1 font-mono text-[10px] leading-none tracking-wider text-[var(--cad-ink-2)] uppercase">
        The agent’s first attempt
      </p>
      <p className="m-0 mb-1 text-[12.5px] leading-snug font-semibold text-[var(--cad-ink)]">
        {attempt.title}
      </p>
      <ul className="m-0 list-none p-0">
        {attempt.lines.map((line) => (
          <li key={line} className="text-[12px] leading-snug text-[var(--cad-ink)]">
            {line}
          </li>
        ))}
      </ul>
    </section>
  )
}

function SentRound({
  round,
  open,
  onToggle,
}: Readonly<{
  readonly round: AnsweredPlanningQuestionRound
  readonly open: boolean
  readonly onToggle: () => void
}>): ReactElement {
  return (
    <div className="mb-6">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-cad border border-[var(--cad-line-soft)] px-3 py-2"
      >
        <span className="font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
          {sentRoundLabel(round)}
        </span>
        <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">{open ? '▾' : '▸'}</span>
      </button>
      {open ? (
        <div className="mt-3">
          {round.questions.map((answer) => (
            <section key={answer.id} className="mb-4 last:mb-0">
              <h3 className="m-0 mb-1 text-[12px] font-semibold text-[var(--cad-ink)]">
                {answer.question}
              </h3>
              <p className="m-0 text-[12.5px] leading-relaxed text-[var(--cad-ink)]">
                {answer.answer}
              </p>
            </section>
          ))}
        </div>
      ) : null}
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
  const [openRoundOrdinal, setOpenRoundOrdinal] = useState<number | undefined>(undefined)
  const round = questionnaire.currentRound
  const waitingForAnswer = round?.questions.filter(isWaitingForAnswer) ?? []
  const roundFilled = waitingForAnswer.every(
    (question) => draftOf(drafts, question.id).trim().length > 0,
  )

  function writeDraft(questionId: string, value: string): void {
    setDrafts((current) => ({ ...current, [questionId]: value }))
  }

  async function sendRound(current: PlanningQuestionRound): Promise<void> {
    await onSendAnswers(
      current.questions.filter(isWaitingForAnswer).map((question) => ({
        questionId: question.id,
        answer: draftOf(drafts, question.id).trim(),
      })),
    )
    setDrafts({})
  }

  return (
    <div>
      <h2 className="m-0 mb-1 font-head text-[17px] font-bold text-[var(--cad-ink)]">
        {questionnaire.stageLabel}
      </h2>
      <p className="m-0 mb-3 font-mono text-[10.5px] tracking-wider text-[var(--cad-ink-2)] uppercase">
        {round === undefined ? null : countLabel(questionnaire, round, drafts)}
      </p>
      {round?.firstAttempt === undefined ? null : <FirstAttempt attempt={round.firstAttempt} />}
      {questionnaire.sentRounds.map((sentRound) => (
        <SentRound
          key={sentRound.ordinal}
          round={sentRound}
          open={openRoundOrdinal === sentRound.ordinal}
          onToggle={() => {
            setOpenRoundOrdinal(
              openRoundOrdinal === sentRound.ordinal ? undefined : sentRound.ordinal,
            )
          }}
        />
      ))}
      {round === undefined ? null : (
        <>
          {waitingForAnswer.map((question) => (
            <section key={question.id} className="mb-4 last:mb-0">
              <h3 className="m-0 mb-1 text-[13px] font-semibold text-[var(--cad-ink)]">
                {question.question}
              </h3>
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
        </>
      )}
    </div>
  )
}
