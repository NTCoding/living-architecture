import type { ReactElement } from 'react'
import { useParams } from 'react-router-dom'
import { Button, EmptyState, ErrorNotice, GlassPanel } from '../../design-system/primitives'
import { AgentConversations } from './agent-conversations'
import { CollapsedSection } from './collapsed-section'
import { attentionOf } from './open-conversations'
import { ReviewFindings } from './review-findings'
import { TechnicalDetails } from './technical-details'
import { TicketHeader } from './ticket-header'
import { TicketStatusPanel } from './ticket-status-panel'
import { useRunDetails } from './use-run-details'

/** @riviere-role ui-page */
export function RunDetailsPage(): ReactElement {
  const { runId } = useParams<{ runId: string }>()
  const { run, settings, epic, loading, errorMessage, retry } = useRunDetails(runId)

  if (loading && run === undefined) {
    return (
      <GlassPanel padding="sm">
        <span className="font-mono text-[11px] text-[var(--cad-ink-2)]">LOADING THE TICKET…</span>
      </GlassPanel>
    )
  }

  if (errorMessage !== undefined && run === undefined) {
    return (
      <ErrorNotice
        title="The ticket failed to load"
        message={errorMessage}
        action={
          <Button type="button" size="sm" variant="secondary" onClick={retry}>
            Retry
          </Button>
        }
      />
    )
  }

  if (run === undefined) {
    return (
      <EmptyState
        title="Ticket not found"
        description="No agents have worked on this ticket. Look for it on the In Progress page."
      />
    )
  }

  return (
    <div className="space-y-4" data-testid={`run-details-${String(run.issueNumber)}`}>
      <TicketHeader
        title={run.title ?? run.runId}
        issueNumber={run.issueNumber}
        issueUrl={run.issueUrl}
        epic={epic}
        attention={attentionOf(run)}
      />
      <TicketStatusPanel run={run} settings={settings} />
      <AgentConversations run={run} />
      <ReviewFindings findings={run.reviewFindings} />
      <CollapsedSection title="Technical details">
        <TechnicalDetails run={run} />
      </CollapsedSection>
    </div>
  )
}
