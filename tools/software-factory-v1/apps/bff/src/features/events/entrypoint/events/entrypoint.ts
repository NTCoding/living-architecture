import type { Context } from 'hono'
import { streamSSE, type SSEStreamingApi } from 'hono/streaming'
import type {
  FactoryChangeKind,
  FactoryChangeWatcher,
} from '../../../../infra/external-clients/factory-changes/factory-change-watcher'

/** @riviere-role command-use-case-input */
export interface EventsEntrypointInput {
  readonly watcher: FactoryChangeWatcher
}

/** @riviere-role sse-stream-entrypoint */
export function createEventsEntrypoint(
  input: EventsEntrypointInput,
): (context: Context) => Response {
  return (context) => streamSSE(context, (stream) => holdFactoryEventStream(stream, input.watcher))
}

/** @riviere-role sse-stream-entrypoint */
export async function holdFactoryEventStream(
  stream: SSEStreamingApi,
  watcher: FactoryChangeWatcher,
): Promise<void> {
  await stream.writeSSE({ event: 'ready', data: 'factory-events' })
  await streamFactoryEvents(
    watcher,
    (change) => {
      void stream.writeSSE({ event: change, data: change })
    },
    (onAbort) => {
      stream.onAbort(onAbort)
    },
  )
}

/** @riviere-role sse-stream-entrypoint */
export function streamFactoryEvents(
  watcher: FactoryChangeWatcher,
  writeEvent: (change: FactoryChangeKind) => void,
  registerAbort: (onAbort: () => void) => void,
): Promise<void> {
  const unsubscribe = watcher.subscribe(writeEvent)
  registerAbort(unsubscribe)
  return new Promise<void>((resolve) => {
    registerAbort(resolve)
  })
}
