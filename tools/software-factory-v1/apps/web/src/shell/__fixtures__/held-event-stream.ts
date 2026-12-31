import type { FactoryClient } from '../../runtime/factory-client'

interface HeldEventStream {
  readonly subscribe: FactoryClient['subscribe']
  readonly emit: (eventName: string) => void
}

export function heldEventStream(): HeldEventStream {
  const listeners = new Set<(eventName: string) => void>()
  return {
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    emit: (eventName) => {
      for (const listener of listeners) {
        listener(eventName)
      }
    },
  }
}
