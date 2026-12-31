import { act, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryStorage } from '../runtime/__fixtures__/memory-storage'
import { LocalFactoryClient } from '../runtime/local-factory-client'
import { heldEventStream } from './__fixtures__/held-event-stream'
import { subscribedFactoryClient } from './__fixtures__/subscribed-factory-client'
import { FactoryApp } from './app'

describe('FactoryApp event stream', () => {
  it('subscribes to the events of the factory when it opens', async () => {
    const subscribe = vi.fn(() => () => undefined)
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      subscribe,
    )

    render(<FactoryApp client={client} initialEntries={['/']} />)

    await waitFor(() => {
      expect(subscribe).toHaveBeenCalledWith(expect.any(Function))
    })
  })

  it('does not read the boards a second time when the event stream first opens', async () => {
    const events = heldEventStream()
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      events.subscribe,
    )
    vi.spyOn(client, 'getAllEpicsBoard')
    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('Software Factory UX')
    const readsBeforeOpen = vi.mocked(client.getAllEpicsBoard).mock.calls.length

    act(() => {
      events.emit('connection-restored')
    })

    expect(client.getAllEpicsBoard).toHaveBeenCalledTimes(readsBeforeOpen)
  })

  it('reads the boards again when the event stream comes back after a drop', async () => {
    const events = heldEventStream()
    const client = subscribedFactoryClient(
      new LocalFactoryClient({ storage: createMemoryStorage() }),
      events.subscribe,
    )
    vi.spyOn(client, 'getAllEpicsBoard')
    render(<FactoryApp client={client} initialEntries={['/']} />)
    await screen.findByText('Software Factory UX')
    const readsBeforeDrop = vi.mocked(client.getAllEpicsBoard).mock.calls.length

    act(() => {
      events.emit('connection-lost')
    })
    act(() => {
      events.emit('connection-restored')
    })

    await waitFor(() => {
      expect(vi.mocked(client.getAllEpicsBoard).mock.calls.length).toBeGreaterThan(readsBeforeDrop)
    })
  })
})
