import type { ReactElement } from 'react'
import { ErrorNotice } from '../../design-system/primitives'
import type { AbsentAgent } from './absent-agent'

const HOW_TO_CONNECT =
  'Start your agent in this repository and tell it to connect to the factory. It begins by itself.'

function titleOf(absentAgent: AbsentAgent): string {
  switch (absentAgent.kind) {
    case 'never-seen':
      return 'No agent is connected'
    case 'gone-quiet':
      return `The agent was last here at ${new Date(absentAgent.lastSeenAt).toTimeString().slice(0, 5)}`
  }
}

/** @riviere-role ui-component */
export interface AbsentAgentNoticeProps {
  readonly absentAgent: AbsentAgent
  /** What waits for the agent, in full sentences. */
  readonly waitingWork: string
}

/**
 * @riviere-role ui-component
 * Takes the place of the sign that the agent is at work, because nothing happens until the person
 * connects one.
 */
export function AbsentAgentNotice({
  absentAgent,
  waitingWork,
}: Readonly<AbsentAgentNoticeProps>): ReactElement {
  return (
    <ErrorNotice
      severity="warning"
      title={titleOf(absentAgent)}
      message={`${waitingWork} ${HOW_TO_CONNECT}`}
    />
  )
}
