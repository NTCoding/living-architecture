import { useState, type ReactElement } from 'react'
import { ErrorNotice } from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { QuestionnairePanel } from './questionnaire-panel'
import type { QuestionnaireView } from './questionnaire-view'

/** @riviere-role ui-component */
export interface StageQuestionnaireProps {
  readonly epicSlug: string
  readonly questionnaire: QuestionnaireView
  readonly busy: boolean
  readonly reloadWorkspace: () => Promise<void>
  readonly runBusyAction: (task: () => Promise<void>) => Promise<void>
}

/**
 * @riviere-role ui-component
 * The questions of a stage. A refused answer keeps the reason under the questions and throws again,
 * so the panel keeps what the person wrote.
 */
export function StageQuestionnaire({
  epicSlug,
  questionnaire,
  busy,
  reloadWorkspace,
  runBusyAction,
}: Readonly<StageQuestionnaireProps>): ReactElement {
  const { client } = useFactoryRuntime()
  const [refusal, setRefusal] = useState<string | undefined>(undefined)
  return (
    <>
      <QuestionnairePanel
        questionnaire={questionnaire}
        busy={busy}
        onSendAnswers={async (answers) => {
          try {
            await runBusyAction(async () => {
              await client.sendPlanningStageAnswers({
                epicSlug,
                stage: questionnaire.stage,
                answers,
              })
              setRefusal(undefined)
              await reloadWorkspace()
            })
          } catch (error) {
            setRefusal(error instanceof Error ? error.message : 'The answers were not accepted.')
            throw error
          }
        }}
      />
      {refusal === undefined ? null : (
        <ErrorNotice title="Your answers were not sent" message={refusal} />
      )}
    </>
  )
}
