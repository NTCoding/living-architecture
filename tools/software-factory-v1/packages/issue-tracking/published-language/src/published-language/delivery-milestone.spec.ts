import { describe, expect, it } from 'vitest'
import { DELIVERY_PLAN_PRESENCE, parseMilestoneTicketGroup } from '../index'

const MILESTONE = {
  code: 'M1',
  title: 'Flow-First Shell',
  deliverables: [],
  mergedCount: 0,
  totalCount: 0,
}

describe('DELIVERY_PLAN_PRESENCE', () => {
  it('lists the values present, missing', () => {
    expect(DELIVERY_PLAN_PRESENCE).toStrictEqual(['present', 'missing'])
  })
})

describe('parseMilestoneTicketGroup', () => {
  it('accepts a milestone without deliverables', () => {
    const parsed = parseMilestoneTicketGroup(MILESTONE)

    expect(parsed.success).toBe(true)
  })

  it('rejects a milestone with an empty code', () => {
    const parsed = parseMilestoneTicketGroup({ ...MILESTONE, code: '' })

    expect(parsed.success).toBe(false)
  })
})
