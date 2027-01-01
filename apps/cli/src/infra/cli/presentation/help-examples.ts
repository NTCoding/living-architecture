/** @riviere-role cli-output-formatter */
export function parseExampleOutput(helpText: string): readonly string[] {
  const lines = helpText.trimEnd().split('\n')
  const heading = lines.indexOf('Example output:')
  if (heading === -1) {
    return []
  }
  return lines.slice(heading + 1).map((line) => line.replace(/^ {2}/, ''))
}

/** @riviere-role cli-output-formatter */
export function formatExamples(examples: readonly string[]): readonly string[] {
  if (examples.length === 0) {
    return []
  }

  const lines = ['**Examples:**', '```bash']
  for (const example of examples) {
    lines.push(example.replace(/^\$\s*/, '').replace(/^#\s*/, '# '))
  }
  lines.push('```', '')
  return lines
}

/** @riviere-role cli-output-formatter */
export function formatExampleOutput(exampleOutput: readonly string[]): readonly string[] {
  if (exampleOutput.length === 0) {
    return []
  }

  return ['```text', ...exampleOutput, '```', '']
}
