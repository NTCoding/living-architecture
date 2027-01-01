import { afterEach, describe, expect, it, vi } from 'vitest'
import { writeTextOutput } from './write-text-output'

const exitCodeOfTheTestRun = process.exitCode

afterEach(() => {
  process.exitCode = exitCodeOfTheTestRun
  vi.restoreAllMocks()
})

describe('writeTextOutput', () => {
  it('ends the text with a new line', () => {
    const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true)

    writeTextOutput({ text: 'No runs yet.', exitCode: 0 })

    expect(write).toHaveBeenCalledWith('No runs yet.\n')
  })

  it('ends the process with the exit code', () => {
    vi.spyOn(process.stdout, 'write').mockReturnValue(true)

    writeTextOutput({ text: 'The run is paused until you reply.', exitCode: 3 })

    expect(process.exitCode).toBe(3)
  })

  it('writes the reason of a failure to stderr', () => {
    vi.spyOn(process.stdout, 'write').mockReturnValue(true)
    const write = vi.spyOn(process.stderr, 'write').mockReturnValue(true)

    writeTextOutput({ text: 'The run failed.', exitCode: 1, error: 'gh rejected the push.' })

    expect(write).toHaveBeenCalledWith('gh rejected the push.\n')
  })

  it('writes nothing to stdout when the reason is all there is', () => {
    const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true)
    vi.spyOn(process.stderr, 'write').mockReturnValue(true)

    writeTextOutput({ text: null, exitCode: 1, error: 'gh rejected the push.' })

    expect(write).not.toHaveBeenCalled()
  })
})
