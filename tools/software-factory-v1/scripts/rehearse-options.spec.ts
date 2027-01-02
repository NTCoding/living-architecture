import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  MissingRehearsalOptions,
  recorderRefusalFor,
  rehearsalOptionsIn,
  requireRecorderFirstOnPath,
  RecorderNotFirstOnPath,
  UnknownRehearsalPhase,
  REHEARSAL_PHASE_NAMES,
} from './rehearse-options'

const PREFLIGHT = path.join(tmpdir(), 'factory-preflight')
const COPY = path.join(PREFLIGHT, 'repo')
const RECORDER = path.join(PREFLIGHT, 'bin')
const REPORT_DIRECTORY = PREFLIGHT

describe('rehearsalOptionsIn', () => {
  it('reads the checkout, the recorder and the report directory from the flags', () => {
    const options = rehearsalOptionsIn([
      '--copy',
      COPY,
      '--recorder',
      RECORDER,
      '--report-dir',
      REPORT_DIRECTORY,
    ])

    expect(options).toStrictEqual({
      copyDirectory: COPY,
      recorderDirectory: RECORDER,
      reportDirectory: REPORT_DIRECTORY,
      phaseNames: REHEARSAL_PHASE_NAMES,
    })
  })

  it('reads the checkout and the recorder from the environment variables', () => {
    const options = rehearsalOptionsIn(
      [],
      { REHEARSAL_COPY: COPY, REHEARSAL_RECORDER: RECORDER },
      '/elsewhere',
    )

    expect(options.copyDirectory).toBe(COPY)
    expect(options.recorderDirectory).toBe(RECORDER)
  })

  it('writes the report to the default directory when no flag names one', () => {
    const options = rehearsalOptionsIn(['--copy', COPY, '--recorder', RECORDER], {}, '/elsewhere')

    expect(options.reportDirectory).toBe('/elsewhere')
  })

  it('reads --copy rather than REHEARSAL_COPY when both are there', () => {
    const options = rehearsalOptionsIn(
      ['--copy', COPY],
      { REHEARSAL_COPY: path.join(PREFLIGHT, 'somewhere-else'), REHEARSAL_RECORDER: RECORDER },
      '/elsewhere',
    )

    expect(options.copyDirectory).toBe(COPY)
  })

  it('returns every phase in order when no phase is named', () => {
    const options = rehearsalOptionsIn(['--copy', COPY, '--recorder', RECORDER])

    expect(options.phaseNames).toStrictEqual(['live', 'missing', 'source', 'main', 'sandbox', 'pi'])
  })

  it('returns only the phases in --only', () => {
    const options = rehearsalOptionsIn([
      '--copy',
      COPY,
      '--recorder',
      RECORDER,
      '--only=sandbox,pi',
    ])

    expect(options.phaseNames).toStrictEqual(['sandbox', 'pi'])
  })

  it('throws MissingRehearsalOptions when no checkout was named', () => {
    expect(() => rehearsalOptionsIn(['--recorder', RECORDER], {})).toThrow(MissingRehearsalOptions)
    expect(() => rehearsalOptionsIn(['--recorder', RECORDER], {})).toThrow(
      'the rehearsal needs --copy <a checkout of this repo> and --recorder <the directory that holds the stand-in gh>.',
    )
  })

  it('throws MissingRehearsalOptions when no recorder was named', () => {
    expect(() => rehearsalOptionsIn(['--copy', COPY], {})).toThrow(MissingRehearsalOptions)
  })

  it('throws UnknownRehearsalPhase for a phase that does not exist', () => {
    expect(() =>
      rehearsalOptionsIn(['--copy', COPY, '--recorder', RECORDER, '--only=sandbx']),
    ).toThrow(UnknownRehearsalPhase)
  })

  it('states the phase that does not exist', () => {
    expect(() =>
      rehearsalOptionsIn(['--copy', COPY, '--recorder', RECORDER, '--only=sandbx']),
    ).toThrow('no phase named sandbx')
  })
})

describe('recorderRefusalFor', () => {
  it('returns undefined when gh is inside the recorder directory', () => {
    const refusal = recorderRefusalFor(path.join(RECORDER, 'gh'), RECORDER)

    expect(refusal).toBeUndefined()
  })

  it('returns a refusal with the path of a gh that is not the recorder', () => {
    const refusal = recorderRefusalFor('/usr/local/bin/gh', RECORDER)

    expect(refusal).toBe(
      `put the recorder first on PATH and pass --recorder <its directory>: gh resolves to ${path.join('/usr/local/bin', 'gh')}, and this rehearsal never calls the real GitHub.`,
    )
  })

  it('returns a refusal that says gh resolves to nothing when no gh is on the path', () => {
    const refusal = recorderRefusalFor('', RECORDER)

    expect(refusal).toBe(
      'put the recorder first on PATH and pass --recorder <its directory>: gh resolves to nothing, and this rehearsal never calls the real GitHub.',
    )
  })

  it('returns undefined when gh is inside a relative recorder directory', () => {
    const refusal = recorderRefusalFor(path.join(process.cwd(), 'bin', 'gh'), 'bin')

    expect(refusal).toBeUndefined()
  })
})

describe('requireRecorderFirstOnPath', () => {
  it('does not throw when the recorder is first on the path', () => {
    expect(() => requireRecorderFirstOnPath(path.join(RECORDER, 'gh'), RECORDER)).not.toThrow()
  })

  it('throws RecorderNotFirstOnPath when another gh is first on the path', () => {
    expect(() => requireRecorderFirstOnPath('/usr/local/bin/gh', RECORDER)).toThrow(
      RecorderNotFirstOnPath,
    )
  })

  it('states that the rehearsal never calls the real GitHub', () => {
    expect(() => requireRecorderFirstOnPath('/usr/local/bin/gh', RECORDER)).toThrow(
      'and this rehearsal never calls the real GitHub.',
    )
  })
})
