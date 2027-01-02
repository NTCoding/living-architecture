/** @riviere-role ui-state-hook */
export function formatDuration(totalSeconds: number): string {
  const wholeSeconds = Math.round(totalSeconds)
  const minutes = Math.floor(wholeSeconds / 60)
  const seconds = wholeSeconds % 60
  if (minutes === 0) {
    return `${String(seconds)}s`
  }
  return `${String(minutes)}m ${String(seconds).padStart(2, '0')}s`
}

/**
 * The time of day where the person is, such as "20:09".
 * @riviere-role ui-state-hook
 */
export function formatTimeOfDay(isoTime: string): string {
  return new Date(isoTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}
