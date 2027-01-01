import { describe, it, expect, vi, afterEach } from 'vitest'
import { writeTextOutput } from './write-text-output'

describe('writeTextOutput', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('logs the text of the output', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined)

    writeTextOutput({ text: '3 entry points\n\nUI  Checkout' })

    expect(logSpy).toHaveBeenCalledTimes(1)
    expect(logSpy).toHaveBeenCalledWith('3 entry points\n\nUI  Checkout')
  })
})
