import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../../runtime/__fixtures__/memory-storage'
import type { FactoryRuntimeReport } from '../../runtime/factory-client'
import { LocalFactoryClient } from '../../runtime/local-factory-client'
import { subscribedFactoryClient } from '../../shell/__fixtures__/subscribed-factory-client'
import { FactoryApp } from '../../shell/app'
import { absentAgentIn } from './absent-agent'

const NOW = Date.parse('2026-12-31T14:00:00.000Z')

function openStageThatWaitsForTheAgent(
  report: Omit<FactoryRuntimeReport, 'environment' | 'readOnly'>,
): void {
  const client = subscribedFactoryClient(
    new LocalFactoryClient({ storage: createMemoryStorage() }),
    () => () => undefined,
    {
      runtimeMode: 'bff',
      runtimeReport: { environment: 'repository', readOnly: false, ...report },
    },
  )
  render(<FactoryApp client={client} initialEntries={['/epics/eclair-filters']} />)
}

describe('a stage that waits for the agent', () => {
  it('asks the person to connect an agent when none has been here', async () => {
    openStageThatWaitsForTheAgent({ agentMode: 'connected', agentLastSeenAt: null })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No agent is connectedThe agent writes your questions next. Start your agent in this repository and tell it to connect to the factory. It begins by itself.',
    )
    expect(screen.queryByText('The agent is composing your questions.')).not.toBeInTheDocument()
  })

  it('shows when the agent was last here once it has been away for long', async () => {
    openStageThatWaitsForTheAgent({
      agentMode: 'connected',
      agentLastSeenAt: '2026-01-05T09:12:00.000Z',
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /The agent was last here at \d\d:12/u,
    )
  })

  it('shows the work of the agent a few seconds after it connects', async () => {
    const lastSeenTimes = [null, new Date().toISOString()]
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    const connecting = Object.assign(
      subscribedFactoryClient(client, () => () => undefined),
      {
        getRuntimeReport: async (): Promise<FactoryRuntimeReport> => ({
          environment: 'repository',
          readOnly: false,
          agentMode: 'connected',
          agentLastSeenAt:
            (lastSeenTimes.length > 1 ? lastSeenTimes.shift() : lastSeenTimes.at(0)) ?? null,
        }),
      },
    )
    vi.useFakeTimers({ shouldAdvanceTime: true })
    render(<FactoryApp client={connecting} initialEntries={['/epics/eclair-filters']} />)

    await vi.advanceTimersByTimeAsync(12_000)
    vi.useRealTimers()

    expect(await screen.findByText('The agent is composing your questions.')).toBeInTheDocument()
  })

  it('shows the work of an agent that looked for work a moment ago', async () => {
    openStageThatWaitsForTheAgent({
      agentMode: 'connected',
      agentLastSeenAt: new Date().toISOString(),
    })

    expect(await screen.findByText('The agent is composing your questions.')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('absentAgentIn', () => {
  it('counts pi as present, because the run starts it for each job', () => {
    expect(
      absentAgentIn(
        {
          report: {
            environment: 'sandbox',
            readOnly: false,
            agentMode: 'pi',
            agentLastSeenAt: null,
          },
          readAt: NOW,
        },
        'prd',
      ),
    ).toBeUndefined()
  })

  it('counts an agent as present for half an hour after it took a job', () => {
    expect(
      absentAgentIn(
        {
          report: {
            environment: 'repository',
            readOnly: false,
            agentMode: 'connected',
            agentLastSeenAt: '2026-12-31T13:30:00.000Z',
          },
          readAt: NOW,
        },
        'prd',
      ),
    ).toBeUndefined()
  })

  it('counts an agent as present for an hour in the architecture stage', () => {
    expect(
      absentAgentIn(
        {
          report: {
            environment: 'repository',
            readOnly: false,
            agentMode: 'connected',
            agentLastSeenAt: '2026-12-31T13:00:00.000Z',
          },
          readAt: NOW,
        },
        'architecture',
      ),
    ).toBeUndefined()
  })
})
