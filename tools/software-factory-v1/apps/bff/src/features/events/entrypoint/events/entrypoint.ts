import type { Context } from 'hono'
import { streamSSE, type SSEStreamingApi } from 'hono/streaming'
import type {
  FilesystemWatchEvent,
  NodeFsWatcher,
} from '../../../../infra/external-clients/node-fs-watcher/node-fs-watcher'

/** @riviere-role command-use-case-input */
export interface EventsEntrypointInput {
  readonly watcher: NodeFsWatcher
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
  watcher: NodeFsWatcher,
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
  watcher: NodeFsWatcher,
  writeEvent: (change: 'planning-changed' | 'telemetry-changed') => void,
  registerAbort: (onAbort: () => void) => void,
): Promise<void> {
  const unsubscribe = watcher.subscribe((event: FilesystemWatchEvent) => {
    writeEvent(event === 'directory-changed' ? 'planning-changed' : 'telemetry-changed')
  })
  registerAbort(unsubscribe)
  return new Promise<void>((resolve) => {
    registerAbort(resolve)
  })
}
