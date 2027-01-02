import { afterEach, describe, expect, it, vi } from 'vitest'
import { subscribeToFactoryEvents, type EventSourceLike } from './factory-event-stream'

function stubEventSource(): {
  readonly source: EventSourceLike
  readonly listeners: Map<string, () => void>
  readonly state: { closed: boolean }
} {
  const listeners = new Map<string, () => void>()
  const state = { closed: false }
  return {
    listeners,
    state,
    source: {
      addEventListener: (event, listener) => {
        listeners.set(event, listener)
      },
      close: () => {
        state.closed = true
      },
    },
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('subscribeToFactoryEvents', () => {
  it('forwards each source event under the name the factory client uses', () => {
    const { source, listeners } = stubEventSource()
    const received: string[] = []

    subscribeToFactoryEvents({
      url: '/api/events',
      eventSourceFactory: () => source,
      onEvent: (event) => received.push(event),
    })
    listeners.get('planning-changed')?.()
    listeners.get('telemetry-changed')?.()
    listeners.get('error')?.()
    listeners.get('open')?.()

    expect(received).toStrictEqual([
      'planning-changed',
      'telemetry-changed',
      'connection-lost',
      'connection-restored',
    ])
  })

  it('closes the event source when the subscriber unsubscribes', () => {
    const { source, state } = stubEventSource()
    const unsubscribe = subscribeToFactoryEvents({
      url: '/api/events',
      eventSourceFactory: () => source,
      onEvent: () => undefined,
    })

    unsubscribe()

    expect(state.closed).toBe(true)
  })

  it('opens the browser event source at the url when no factory is given', () => {
    const openedUrls: string[] = []
    const listeners = new Map<string, () => void>()
    vi.stubGlobal(
      'EventSource',
      class {
        constructor(url: string) {
          openedUrls.push(url)
        }
        addEventListener(event: string, listener: () => void): void {
          listeners.set(event, listener)
        }
        close(): void {
          listeners.clear()
        }
      },
    )
    const received: string[] = []

    const unsubscribe = subscribeToFactoryEvents({
      url: '/api/events',
      eventSourceFactory: undefined,
      onEvent: (event) => received.push(event),
    })
    listeners.get('open')?.()
    unsubscribe()

    expect(openedUrls).toStrictEqual(['/api/events'])
    expect(received).toStrictEqual(['connection-restored'])
  })
})
