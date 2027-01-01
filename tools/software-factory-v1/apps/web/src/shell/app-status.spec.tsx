import { act, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { FactoryRuntimeReport } from '../runtime/factory-client'
import { createMemoryStorage } from '../runtime/__fixtures__/memory-storage'
import { FactoryHttpError } from '../runtime/factory-http-error'
import { LocalFactoryClient } from '../runtime/local-factory-client'
import { heldEventStream } from './__fixtures__/held-event-stream'
import { subscribedFactoryClient } from './__fixtures__/subscribed-factory-client'
import { FactoryApp } from './app'

class TestNetworkError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TestNetworkError'
  }
}

const SANDBOX_REPORT: FactoryRuntimeReport = {
  environment: 'sandbox',
  readOnly: false,
  agentMode: 'connected',
  agentLastSeenAt: null,
}

describe('FactoryApp status', () => {
  it('reads DEMO DATA when the page reads demo data', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('DEMO DATA')).toBeInTheDocument()
  })

  it('reads SANDBOX when the factory runs in a sandbox', async () => {
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      { runtimeMode: 'bff', runtimeReport: SANDBOX_REPORT },
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('SANDBOX')).toBeInTheDocument()
  })

  it.each([
    { environment: 'repository', label: 'READ ONLY' },
    { environment: 'sandbox', label: 'SANDBOX · READ ONLY' },
  ] as const)(
    'reads $label when the factory refuses every change to a $environment',
    async ({ environment, label }) => {
      const client = subscribedFactoryClient(
        new LocalFactoryClient({ storage: createMemoryStorage() }),
        () => () => undefined,
        { runtimeMode: 'bff', runtimeReport: { ...SANDBOX_REPORT, environment, readOnly: true } },
      )

      render(<FactoryApp client={client} initialEntries={['/']} />)

      expect(await screen.findByText(label)).toBeInTheDocument()
    },
  )

  it('reads SERVER OFFLINE once the event stream drops', async () => {
    const events = heldEventStream()
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      events.subscribe,
      { runtimeMode: 'bff', runtimeReport: SANDBOX_REPORT },
    )
    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('SANDBOX')

    act(() => {
      events.emit('connection-lost')
    })

    expect(await screen.findByText('SERVER OFFLINE')).toBeInTheDocument()
  })

  it('stops reading SERVER OFFLINE once the event stream comes back', async () => {
    const events = heldEventStream()
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      events.subscribe,
      { runtimeMode: 'bff', runtimeReport: SANDBOX_REPORT },
    )
    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('SANDBOX')
    act(() => {
      events.emit('connection-lost')
    })
    await screen.findByText('SERVER OFFLINE')

    act(() => {
      events.emit('connection-restored')
    })

    await waitFor(() => {
      expect(screen.queryByText('SERVER OFFLINE')).toBeNull()
    })
  })

  it('does not read SANDBOX when the factory runs in a repository', async () => {
    const baseClient = new LocalFactoryClient({ storage: createMemoryStorage() })
    const repoClient = subscribedFactoryClient(baseClient, () => () => undefined, {
      runtimeMode: 'bff',
      runtimeReport: {
        environment: 'repository',
        readOnly: false,
        agentMode: 'connected',
        agentLastSeenAt: null,
      },
    })

    render(<FactoryApp client={repoClient} initialEntries={['/']} />)

    expect(await screen.findByText('Software Factory UX')).toBeInTheDocument()
    expect(screen.queryByText('SANDBOX')).toBeNull()
  })

  it('reads AGENT: pi when the factory started pi itself', async () => {
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      {
        runtimeMode: 'bff',
        runtimeReport: {
          environment: 'repository',
          readOnly: false,
          agentMode: 'pi',
          agentLastSeenAt: null,
        },
      },
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('AGENT: pi')).toBeInTheDocument()
  })

  it('reads AGENT: not seen yet when no agent has connected', async () => {
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      {
        runtimeMode: 'bff',
        runtimeReport: {
          environment: 'repository',
          readOnly: false,
          agentMode: 'connected',
          agentLastSeenAt: null,
        },
      },
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('AGENT: not seen yet')).toBeInTheDocument()
  })

  it('reads the time the agent was last seen', async () => {
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      {
        runtimeMode: 'bff',
        runtimeReport: {
          environment: 'repository',
          readOnly: false,
          agentMode: 'connected',
          agentLastSeenAt: '2026-12-05T23:14:07.000Z',
        },
      },
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByLabelText(/^AGENT: last seen \d{2}:\d{2}:\d{2}$/)).toBeInTheDocument()
  })

  it('reads no AGENT status when the page reads demo data', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('DEMO DATA')).toBeInTheDocument()
    expect(screen.queryByText(/^AGENT:/)).toBeNull()
  })

  it('reads SERVER OFFLINE when the first read of the boards fails', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard').mockRejectedValue(new TestNetworkError('Network down'))

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('SERVER OFFLINE')).toBeInTheDocument()
  })

  it.each([
    { failure: 'written by the factory', code: 'internal-error', shown: 0 },
    { failure: 'without a readable reason', code: 'request-failed', shown: 1 },
  ])('shows SERVER OFFLINE $shown times after a failure $failure', async ({ code, shown }) => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard').mockRejectedValue(
      new FactoryHttpError(500, code, 'The epics are unreadable'),
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('All Epics board failed to load')).toBeInTheDocument()
    expect(screen.queryAllByText('SERVER OFFLINE')).toHaveLength(shown)
  })
})
