import { describe, expect, it } from 'vitest'
import { CheckFailure } from './check-failure'

const check = { name: 'main', url: 'https://github.test/checks/main' }

function quietLines(count: number): readonly string[] {
  return Array.from({ length: count }, (_, index) => `line ${String(index + 1)}`)
}

function logOf(...lines: readonly string[]): string {
  return CheckFailure.parse({ ...check, log: lines.join('\n') }).text()
}

describe('CheckFailure', () => {
  it('shows a short log as a whole', () => {
    expect(logOf('pnpm verify', 'exit code 1')).toBe(
      [
        'The check main failed: https://github.test/checks/main',
        'The end of its log:',
        '<log>',
        'pnpm verify',
        'exit code 1',
        '</log>',
      ].join('\n'),
    )
  })

  it('says that there is no log when GitHub has none', () => {
    expect(logOf(' ')).toBe(
      'The check main failed: https://github.test/checks/main\nGitHub has no log of this check.',
    )
  })

  it('leaves out the start of a long log', () => {
    expect(logOf(...quietLines(100))).toContain('<log>\nline 41\nline 42\n')
  })

  it('shows an early error with the lines around it', () => {
    expect(logOf(...quietLines(10), '✖ adds 2 numbers', ...quietLines(100))).toContain(
      '<log>\nline 8\nline 9\nline 10\n✖ adds 2 numbers\nline 1\nline 2\nline 3\n…\nline 41\n',
    )
  })

  it('shows no more than 120 lines of the early errors', () => {
    const errors = quietLines(500).map((line) => `error in ${line}`)

    expect(logOf(...errors).split('\n')).toHaveLength(3 + 120 + 1 + 60 + 1)
  })

  it('cuts a line that is too long', () => {
    expect(logOf('x'.repeat(301))).toContain(`\n${'x'.repeat(300)}…\n`)
  })
})
