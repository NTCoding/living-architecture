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
  it('says “Examples only” when the page shows the examples', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('Examples only')).toBeInTheDocument()
  })

  it('says “Test data” when the factory has made-up epics', async () => {
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      { runtimeMode: 'bff', runtimeReport: SANDBOX_REPORT },
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('Test data')).toBeInTheDocument()
  })

  it.each([
    { environment: 'repository', label: 'Read-only' },
    { environment: 'sandbox', label: 'Test data, read-only' },
  ] as const)(
    'says “$label” when the factory refuses every change to a $environment',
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

  it('says that the factory has stopped once the event stream drops', async () => {
    const events = heldEventStream()
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      events.subscribe,
      { runtimeMode: 'bff', runtimeReport: SANDBOX_REPORT },
    )
    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('Test data')

    act(() => {
      events.emit('connection-lost')
    })

    expect(await screen.findByText('The factory has stopped')).toBeInTheDocument()
  })

  it('no longer says so once the event stream comes back', async () => {
    const events = heldEventStream()
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      events.subscribe,
      { runtimeMode: 'bff', runtimeReport: SANDBOX_REPORT },
    )
    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('Test data')
    act(() => {
      events.emit('connection-lost')
    })
    await screen.findByText('The factory has stopped')

    act(() => {
      events.emit('connection-restored')
    })

    await waitFor(() => {
      expect(screen.queryByText('The factory has stopped')).toBeNull()
    })
  })

  it('says nothing about the data when the factory runs in a repository', async () => {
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
    expect(screen.queryByText('Test data')).toBeNull()
  })

  it('says that the factory runs its own agent', async () => {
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

    expect(await screen.findByText('Planning agent connected')).toBeInTheDocument()
  })

  it('says that no agent is connected', async () => {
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

    expect(await screen.findByText('Planning agent not connected')).toBeInTheDocument()
  })

  it('says since when the agent is gone', async () => {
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

    expect(
      await screen.findByText(/^Planning agent not seen since \d{2}:\d{2}$/),
    ).toBeInTheDocument()
  })

  it('says that an agent is connected while it was here a moment ago', async () => {
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      () => () => undefined,
      {
        runtimeMode: 'bff',
        runtimeReport: { ...SANDBOX_REPORT, agentLastSeenAt: new Date().toISOString() },
      },
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('Planning agent connected')).toBeVisible()
  })

  it('says nothing about an agent when the page shows the examples', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('Examples only')).toBeInTheDocument()
    expect(screen.queryByText(/^Planning agent/)).toBeNull()
  })

  it('says that the factory has stopped when the first read of the boards fails', async () => {
    const client = new LocalFactoryClient({ storage: createMemoryStorage() })
    vi.spyOn(client, 'getAllEpicsBoard').mockRejectedValue(new TestNetworkError('Network down'))

    render(<FactoryApp client={client} initialEntries={['/']} />)

    expect(await screen.findByText('The factory has stopped')).toBeInTheDocument()
  })

  it.each([
    { failure: 'written by the factory', code: 'internal-error', shown: 0 },
    { failure: 'without a readable reason', code: 'request-failed', shown: 1 },
  ])(
    'says that the factory has stopped $shown times after a failure $failure',
    async ({ code, shown }) => {
      const client = new LocalFactoryClient({ storage: createMemoryStorage() })
      vi.spyOn(client, 'getAllEpicsBoard').mockRejectedValue(
        new FactoryHttpError(500, code, 'The epics are unreadable'),
      )

      render(<FactoryApp client={client} initialEntries={['/']} />)

      expect(await screen.findByText('The epics did not load')).toBeInTheDocument()
      expect(screen.queryAllByText('The factory has stopped')).toHaveLength(shown)
    },
  )
})
