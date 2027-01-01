import { describe, expect, it } from 'vitest'
import { formatExampleOutput, formatExamples, parseExampleOutput } from './help-examples'

describe('parseExampleOutput', () => {
  it('returns no lines when the help text has no example output heading', () => {
    expect(
      parseExampleOutput('Usage: riviere query domains\n\nExamples:\n  $ riviere query domains'),
    ).toStrictEqual([])
  })

  it('returns the lines after the heading with trailing blank lines trimmed and two-space indent removed', () => {
    const helpText = [
      'Prints the number of domains.',
      '',
      'Example output:',
      '  3 domains',
      '',
      '  orders    12 components',
      '   ',
      '',
    ].join('\n')

    expect(parseExampleOutput(helpText)).toStrictEqual(['3 domains', '', 'orders    12 components'])
  })

  it('returns no lines when the heading is the last line', () => {
    expect(parseExampleOutput('Prints the number of domains.\n\nExample output:')).toStrictEqual([])
  })
})

describe('formatExamples', () => {
  it('returns no lines when there are no examples', () => {
    expect(formatExamples([])).toStrictEqual([])
  })

  it('strips the shell prompt and normalises comment lines in a bash block', () => {
    const examples = [
      '$ riviere query domains',
      '# list the domains in a graph',
      '#list the domains in json',
      '$ riviere query domains --json',
    ]

    expect(formatExamples(examples)).toStrictEqual([
      '**Examples:**',
      '```bash',
      'riviere query domains',
      '# list the domains in a graph',
      '# list the domains in json',
      'riviere query domains --json',
      '```',
      '',
    ])
  })

  it('keeps examples without a shell prompt or comment prefix unchanged', () => {
    const examples = ['riviere query trace "orders:api:postOrders"', '  riviere query components']

    expect(formatExamples(examples)).toStrictEqual([
      '**Examples:**',
      '```bash',
      'riviere query trace "orders:api:postOrders"',
      '  riviere query components',
      '```',
      '',
    ])
  })
})

describe('formatExampleOutput', () => {
  it('returns no lines when there is no example output', () => {
    expect(formatExampleOutput([])).toStrictEqual([])
  })

  it('wraps the example output in a text block', () => {
    const exampleOutput = ['3 domains', '', 'orders    12 components']

    expect(formatExampleOutput(exampleOutput)).toStrictEqual([
      '```text',
      '3 domains',
      '',
      'orders    12 components',
      '```',
      '',
    ])
  })
})
