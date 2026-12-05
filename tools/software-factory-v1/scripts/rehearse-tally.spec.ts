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

  it('keeps the first place of a row recorded twice and takes the later state', () => {
    const rows = new RehearsalRows()

    rows.fail('A3', 'the run left the port listening')
    rows.pass('B7', 'the pill read last seen')
    rows.pass('A3', 'SIGINT ended the run')

    expect(rows.recorded().map((row) => row.id)).toStrictEqual(['A3', 'B7'])
    expect(rows.recorded()[0]?.state).toBe('pass')
    expect(rows.recorded()[0]?.evidence).toBe('SIGINT ended the run')
  })

  it('says whether a row was recorded at all', () => {
    const rows = new RehearsalRows()

    expect(rows.has('H1')).toBe(false)

    rows.fail('H1', 'the inbox listed nothing')

    expect(rows.has('H1')).toBe(true)
  })

  it('keeps every row it was given, so two drives of a stage are two rows', () => {
    const rows = new RehearsalRows()

    for (const id of REHEARSAL_ROW_IDS) {
      rows.pass(id, `the ${id} row passed`)
    }

    expect(rows.recorded()).toHaveLength(REHEARSAL_ROW_IDS.length)
  })
})
