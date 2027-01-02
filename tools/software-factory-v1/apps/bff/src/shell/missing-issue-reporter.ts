/**
 * @riviere-role main
 * Every page load reads the boards again, so a missing issue is printed only the first time.
 */
export function createMissingIssueReporter(): (lines: readonly string[]) => void {
  const printed = new Set<string>()
  return (lines) => {
    for (const line of lines.filter((candidate) => !printed.has(candidate))) {
      printed.add(line)
      console.error(line)
    }
  }
}
