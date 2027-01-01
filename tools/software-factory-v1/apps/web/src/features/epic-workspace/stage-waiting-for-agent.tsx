import type { PlanningStage } from '@software-factory/planning-published-language'
import type { ReactElement } from 'react'
import { CrystallisingSheet } from '../../design-system/primitives'
import type { RuntimeReportReading } from '../../runtime/use-runtime-report'
import { absentAgentIn } from './absent-agent'
import { AbsentAgentNotice } from './absent-agent-notice'
import { agentWorkDetail } from './agent-work-detail'
import type { CrystallisingDraft } from './crystallising-draft'

/** @riviere-role ui-component */
export interface StageWaitingForAgentProps {
  readonly draft: CrystallisingDraft
  readonly stage: PlanningStage
  readonly answersSent: boolean
  readonly runtimeReading: RuntimeReportReading | undefined
}

/**
 * @riviere-role ui-component
 * Takes the place of the document while the agent has the next move. It shows the work of the agent,
 * or how to connect one when no agent is there.
 */
export function StageWaitingForAgent({
  draft,
  stage,
  answersSent,
  runtimeReading,
}: Readonly<StageWaitingForAgentProps>): ReactElement {
  const absentAgent = absentAgentIn(runtimeReading, stage)
  if (absentAgent !== undefined) {
    return <AbsentAgentNotice absentAgent={absentAgent} waitingWork={draft.waitingWork} />
  }
  return (
    <CrystallisingSheet
      heading={draft.heading}
      subLabel={draft.subLabel}
      signalLabel={draft.signalLabel}
      sectionTitles={draft.sectionTitles}
      message={draft.message}
      detail={agentWorkDetail({ reading: runtimeReading, stage, answersSent })}
      busy
    />
  )
}
