import { PassThrough } from 'node:stream'
import { describe, expect, it } from 'vitest'
import { askInTerminal } from './ask-in-terminal'

function terminal() {
  return { input: new PassThrough(), output: new PassThrough() }
}

describe('askInTerminal', () => {
  it('returns the line that somebody typed', async () => {
    const at = terminal()
    const asked = askInTerminal('Approve? ', at)
    at.input.write('approve\n')

    expect(await asked).toBe('approve')
  })

  it('shows the prompt', async () => {
    const at = terminal()
    const asked = askInTerminal('Approve? ', at)
    at.input.write('\n')
    await asked

    expect(String(at.output.read())).toContain('Approve? ')
  })

  it('returns nothing when somebody closes the input', async () => {
    const at = terminal()
    const asked = askInTerminal('Approve? ', at)
    at.input.end()

    expect(await asked).toBeNull()
  })
})
