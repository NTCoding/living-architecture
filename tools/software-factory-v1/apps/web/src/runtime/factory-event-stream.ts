/** @riviere-role ui-client */
export interface EventSourceLike {
  addEventListener(event: string, listener: () => void): void
  close(): void
}

/** @riviere-role ui-client */
export interface FactoryEventStreamInput {
  readonly url: string
  readonly eventSourceFactory: ((url: string) => EventSourceLike) | undefined
  readonly onEvent: (eventName: string) => void
}

function defaultEventSource(url: string): EventSourceLike {
  return new EventSource(url)
}

/** @riviere-role ui-client */
export function subscribeToFactoryEvents(input: FactoryEventStreamInput): () => void {
  const createEventSource = input.eventSourceFactory ?? defaultEventSource
  const source = createEventSource(input.url)
  source.addEventListener('planning-changed', () => {
    input.onEvent('planning-changed')
  })
  source.addEventListener('telemetry-changed', () => {
    input.onEvent('telemetry-changed')
  })
  source.addEventListener('error', () => {
    input.onEvent('connection-lost')
  })
  source.addEventListener('open', () => {
    input.onEvent('connection-restored')
  })
  return () => {
    source.close()
  }
}
