import type { TextOutput } from './text-output'
import { writeTextOutput } from './write-text-output'

describe('writeTextOutput', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('prints the text of the output once', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const output = { text: '3 fruits\n\napple  12 boxes' } satisfies TextOutput

    writeTextOutput(output)

    expect(logSpy).toHaveBeenCalledTimes(1)
    expect(logSpy).toHaveBeenCalledWith(output.text)
  })
})
