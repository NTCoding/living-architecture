import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { exitCodeOf, reportFilesOf, REPAIRS, tallyLineOf, tallyOf } from './rehearse-report'
import { FEATURES, REHEARSAL_ROW_IDS, RehearsalRows, type RehearsalRowId } from './rehearse-tally'

const COPY = path.join(tmpdir(), 'factory-preflight', 'repo')
const RUN_AT = new Date('2026-01-02T03:04:05.000Z')

function rowsWithOnlyFailures(ids: readonly RehearsalRowId[]): RehearsalRows {
  const rows = new RehearsalRows()
  for (const id of REHEARSAL_ROW_IDS) {
    if (ids.includes(id)) {
      rows.fail(id, `the ${id} row failed`)
      continue
    }
    rows.pass(id, `the ${id} row passed`)
  }
  return rows
}

describe('tallyOf', () => {
  it('reports every required row when the whole rehearsal ran', () => {
    const tally = tallyOf(rowsWithOnlyFailures([]).recorded())

    expect(tally.rows).toHaveLength(REHEARSAL_ROW_IDS.length)
    expect(tally.passed).toBe(REHEARSAL_ROW_IDS.length)
    expect(tally.failures).toStrictEqual([])
  })

  it('reports a required row that was never driven as a failure', () => {
    const tally = tallyOf(
      rowsWithOnlyFailures([])
        .recorded()
        .filter((row) => row.id !== 'E10'),
    )

    expect(tally.failures).toStrictEqual([
      { id: 'E10', feature: FEATURES.E10, state: 'fail', evidence: 'not driven by this rehearsal' },
    ])
  })

  it('lists the rows in the order the tally is read in, whatever order they were driven', () => {
    const rows = new RehearsalRows()
    rows.pass('H1', 'the inbox listed what waits')
    rows.fail('A1', 'the run printed no address')

    const tally = tallyOf(rows.recorded())

    expect(tally.rows[0]?.id).toBe('A1')
    expect(tally.rows[1]?.id).toBe('A2')
    expect(tally.rows.at(-1)?.id).toBe('H1')
  })

  it('keeps the place of a row recorded twice and reports the later evidence', () => {
    const rows = new RehearsalRows()
    rows.fail('A3', 'the run left the port listening')
    rows.pass('A3', 'SIGINT ended the run and the port was free')

    const tally = tallyOf(rows.recorded())

    expect(tally.rows.filter((row) => row.id === 'A3')).toStrictEqual([
      {
        id: 'A3',
        feature: FEATURES.A3,
        state: 'pass',
        evidence: 'SIGINT ended the run and the port was free',
      },
    ])
  })
})

describe('exitCodeOf', () => {
  it('exits 0 when every row passed', () => {
    expect(exitCodeOf(tallyOf(rowsWithOnlyFailures([]).recorded()))).toBe(0)
  })

  it('exits 1 when one row failed', () => {
    expect(exitCodeOf(tallyOf(rowsWithOnlyFailures(['D2']).recorded()))).toBe(1)
  })
})

describe('tallyLineOf', () => {
  it('says how many of the rows passed', () => {
    const tally = tallyOf(rowsWithOnlyFailures(['B4', 'F2']).recorded())

    expect(tallyLineOf(tally)).toBe('41 of 43 rows pass')
  })

  it('says all of them passed when every row passed', () => {
    expect(tallyLineOf(tallyOf(rowsWithOnlyFailures([]).recorded()))).toBe('43 of 43 rows pass')
  })
})

describe('reportFilesOf', () => {
  const tally = tallyOf(rowsWithOnlyFailures(['A8']).recorded())
  const report = reportFilesOf(tally, COPY, RUN_AT)

  it('writes one line per row into the markdown, in the order the tally is read in', () => {
    const rowLines = report.markdown
      .split('\n')
      .filter((line) => line.startsWith('A8 | fail | ') || line.startsWith('H1 | pass | '))

    expect(rowLines).toStrictEqual([
      'A8 | fail | the A8 row failed',
      'H1 | pass | the H1 row passed',
    ])
  })

  it('names the checkout and the moment the run happened', () => {
    expect(report.markdown).toContain(
      `Run at 2026-01-02T03:04:05.000Z against ${COPY} (release bundle on 4900, the gh recorder first on PATH).`,
    )
  })

  it('lists what each row is, so a reader who missed the run can read it', () => {
    expect(report.markdown).toContain(`E5 | ${FEATURES.E5}`)
  })

  it('lists the rows that failed first with the commit that repaired each', () => {
    expect(report.markdown).toContain(
      `A3 | failed | ${REPAIRS[1]?.failed} | repaired by ${REPAIRS[1]?.commit}`,
    )
  })

  it('writes the same rows into the JSON, with the commit that repaired each', () => {
    const written: unknown = JSON.parse(report.json)

    expect(written).toStrictEqual({
      runAt: '2026-01-02T03:04:05.000Z',
      repository: COPY,
      rows: tally.rows.map((row) => {
        const repairedBy = REPAIRS.find((repair) => repair.id === row.id)?.commit
        return {
          id: row.id,
          feature: row.feature,
          state: row.state,
          evidence: row.evidence,
          ...(repairedBy === undefined ? {} : { repairedBy }),
        }
      }),
      repaired: REPAIRS,
    })
  })
})
