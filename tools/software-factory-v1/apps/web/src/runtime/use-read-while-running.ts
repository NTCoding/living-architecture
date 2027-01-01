import { useEffect } from 'react'

const TIME_BETWEEN_READS = 10_000

/**
 * @riviere-role ui-client
 * Reads again every few seconds while something runs. The time of a step grows without a change in
 * the data that the page listens to, because nothing is recorded until the step does something.
 */
export function useReadWhileRunning(isRunning: boolean, readAgain: () => void): void {
  useEffect(() => {
    if (!isRunning) {
      return undefined
    }
    const timer = window.setInterval(readAgain, TIME_BETWEEN_READS)
    return () => {
      window.clearInterval(timer)
    }
  }, [isRunning, readAgain])
}
