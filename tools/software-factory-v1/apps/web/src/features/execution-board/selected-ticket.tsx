import type { RunSettings } from '@software-factory/execution-telemetry-published-language'
import type { TicketToBuild } from '@software-factory/kanban-boards-published-language'
import { useState, type ReactElement } from 'react'
import { GlassPanel, WorkingIndicator } from '../../design-system/primitives'
import { useFactoryRuntime } from '../../runtime/factory-context'
import { StartRunDialog } from './start-run-dialog'
import { runForTicket } from './ticket-to-build-card'

/** @riviere-role ui-component */
export interface SelectedTicketProps {
  readonly ticket: TicketToBuild
  readonly settings: RunSettings | undefined
  readonly onClose: (notice?: string) => void
}

/**
 * Starts the ticket that the person picked. The ticket stays selected after the start, because the
 * board opens its run as soon as the run is recorded. A notice has to be read first.
 * @riviere-role ui-component
 */
export function SelectedTicket({
  ticket,
  settings,
  onClose,
}: Readonly<SelectedTicketProps>): ReactElement {
  const { notifyMutation } = useFactoryRuntime()
  const [started, setStarted] = useState(false)

  if (started) {
    return (
      <GlassPanel elevated>
        <WorkingIndicator label={`Issue #${String(ticket.issueNumber)} starts`} />
      </GlassPanel>
    )
  }
  return (
    <StartRunDialog
      run={runForTicket(ticket)}
      settings={settings}
      onClose={() => {
        onClose()
      }}
      onStarted={(notice) => {
        if (notice === undefined) {
          setStarted(true)
        } else {
          onClose(notice)
        }
        notifyMutation()
      }}
    />
  )
}
