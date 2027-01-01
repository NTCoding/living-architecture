import { describe, expect, it } from 'vitest'
import { FEATURES, REHEARSAL_ROW_IDS, RehearsalRows } from './rehearse-tally'

describe('RehearsalRows', () => {
  it('keeps the evidence of a row it recorded', () => {
    const rows = new RehearsalRows()

    rows.pass('C1', 'the board painted a card for the epic')

    expect(rows.recorded()).toStrictEqual([
      {
        id: 'C1',
        feature: FEATURES.C1,
        state: 'pass',
        evidence: 'the board painted a card for the epic',
      },
    ])
  })

  it('keeps a row that is recorded twice in the place of its first recording', () => {
    const rows = new RehearsalRows()
    rows.fail('A3', 'the run left the port listening')
    rows.pass('B7', 'the page said that the agent is connected')

    rows.pass('A3', 'SIGINT ended the run')

    expect(rows.recorded().map((row) => row.id)).toStrictEqual(['A3', 'B7'])
  })

  it('keeps the state of the later recording of a row that is recorded twice', () => {
    const rows = new RehearsalRows()
    rows.fail('A3', 'the run left the port listening')

    rows.pass('A3', 'SIGINT ended the run')

    expect(rows.recorded()[0]?.state).toBe('pass')
    expect(rows.recorded()[0]?.evidence).toBe('SIGINT ended the run')
  })

  it('does not have a row before it is recorded', () => {
    expect(new RehearsalRows().has('H1')).toBe(false)
  })

  it('has a row once it is recorded', () => {
    const rows = new RehearsalRows()

    rows.fail('H1', 'the inbox listed nothing')

    expect(rows.has('H1')).toBe(true)
  })

  it('records one row for each row id', () => {
    const rows = new RehearsalRows()

    for (const id of REHEARSAL_ROW_IDS) {
      rows.pass(id, `the ${id} row passed`)
    }

    expect(rows.recorded()).toHaveLength(REHEARSAL_ROW_IDS.length)
  })
})
