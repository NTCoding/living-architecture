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

  it('reads the checkout and the recorder from the variables a harness sets', () => {
    const options = rehearsalOptionsIn(
      [],
      { REHEARSAL_COPY: COPY, REHEARSAL_RECORDER: RECORDER },
      '/elsewhere',
    )

    expect(options.copyDirectory).toBe(COPY)
    expect(options.recorderDirectory).toBe(RECORDER)
    expect(options.reportDirectory).toBe('/elsewhere')
  })

  it('prefers a flag over the variable that stands in for it', () => {
    const options = rehearsalOptionsIn(
      ['--copy', COPY],
      { REHEARSAL_COPY: path.join(PREFLIGHT, 'somewhere-else'), REHEARSAL_RECORDER: RECORDER },
      '/elsewhere',
    )

    expect(options.copyDirectory).toBe(COPY)
  })

  it('drives every phase in order when no phase is named', () => {
    const options = rehearsalOptionsIn(['--copy', COPY, '--recorder', RECORDER])

    expect(options.phaseNames).toStrictEqual([
      'live',
      'missing',
      'source',
      'main',
      'sandbox',
      'pi',
      'epic-page',
    ])
  })

  it('drives only the phases named with --only', () => {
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

  it('throws UnknownRehearsalPhase naming the phase it has no row for', () => {
    expect(() =>
      rehearsalOptionsIn(['--copy', COPY, '--recorder', RECORDER, '--only=sandbx']),
    ).toThrow(UnknownRehearsalPhase)
    expect(() =>
      rehearsalOptionsIn(['--copy', COPY, '--recorder', RECORDER, '--only=sandbx']),
    ).toThrow('no phase named sandbx')
  })
})

describe('recorderRefusalFor', () => {
  it('refuses nothing when gh resolves inside the recorder directory', () => {
    const refusal = recorderRefusalFor(path.join(RECORDER, 'gh'), RECORDER)

    expect(refusal).toBeUndefined()
  })

  it('names the gh that resolved when it is not the recorder', () => {
    const refusal = recorderRefusalFor('/usr/local/bin/gh', RECORDER)

    expect(refusal).toBe(
      `put the recorder first on PATH and pass --recorder <its directory>: gh resolves to ${path.join('/usr/local/bin', 'gh')}, and this rehearsal never calls the real GitHub.`,
    )
  })

  it('says nothing resolved when no gh is on the path at all', () => {
    const refusal = recorderRefusalFor('', RECORDER)

    expect(refusal).toBe(
      'put the recorder first on PATH and pass --recorder <its directory>: gh resolves to nothing, and this rehearsal never calls the real GitHub.',
    )
  })

  it('resolves a relative recorder directory before comparing it', () => {
    const refusal = recorderRefusalFor(path.join(process.cwd(), 'bin', 'gh'), 'bin')

    expect(refusal).toBeUndefined()
  })
})

describe('requireRecorderFirstOnPath', () => {
  it('starts the rehearsal when the recorder is first on the path', () => {
    expect(() => requireRecorderFirstOnPath(path.join(RECORDER, 'gh'), RECORDER)).not.toThrow()
  })

  it('throws RecorderNotFirstOnPath carrying the sentence', () => {
    expect(() => requireRecorderFirstOnPath('/usr/local/bin/gh', RECORDER)).toThrow(
      RecorderNotFirstOnPath,
    )
    expect(() => requireRecorderFirstOnPath('/usr/local/bin/gh', RECORDER)).toThrow(
      'and this rehearsal never calls the real GitHub.',
    )
  })
})
