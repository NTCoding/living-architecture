import { useEffect, useState } from 'react'

const TIME_BETWEEN_TICKS = 10_000

/**
 * @riviere-role ui-client
 * Goes up every few seconds while something runs. The time of a step grows without a change in the
 * data that the page listens to, because nothing is recorded until the step does something.
 */
export function useRunningTimeTick(isRunning: boolean): number {
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!isRunning) {
      return undefined
    }
    const timer = window.setInterval(() => {
      setTick((previous) => previous + 1)
    }, TIME_BETWEEN_TICKS)
    return () => {
      window.clearInterval(timer)
    }
  }, [isRunning])

  return tick
}
