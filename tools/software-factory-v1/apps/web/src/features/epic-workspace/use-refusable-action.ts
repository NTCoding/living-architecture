import { useState } from 'react'

/** @riviere-role ui-state-hook */
export interface RefusableAction {
  readonly refusal: string | undefined
  readonly attempt: (task: () => Promise<void>) => Promise<boolean>
}

/**
 * @riviere-role ui-state-hook
 * Runs a change the person asked for, and keeps the reason when the factory refuses it. The answer
 * is whether the change landed, so a form knows if it may let go of the words.
 */
export function useRefusableAction(
  runBusyAction: (task: () => Promise<void>) => Promise<void>,
): RefusableAction {
  const [refusal, setRefusal] = useState<string | undefined>(undefined)

  async function attempt(task: () => Promise<void>): Promise<boolean> {
    try {
      await runBusyAction(task)
      setRefusal(undefined)
      return true
    } catch (error) {
      setRefusal(error instanceof Error ? error.message : 'The factory gave no reason.')
      return false
    }
  }

  return { refusal, attempt }
}
