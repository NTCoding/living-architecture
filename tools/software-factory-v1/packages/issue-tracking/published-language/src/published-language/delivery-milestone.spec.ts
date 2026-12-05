import { describe, expect, it } from 'vitest'
import { DELIVERY_PLAN_PRESENCE, parseMilestoneTicketGroup } from '../index'

describe('MilestoneTicketGroup', () => {
  it('exposes delivery plan presence values', () => {
    expect(DELIVERY_PLAN_PRESENCE).toStrictEqual(['present', 'missing'])
  })

  it('parses a valid MilestoneTicketGroup payload', () => {
    const parsed = parseMilestoneTicketGroup({
      code: 'M1',
      title: 'Flow-First Shell',
      deliverables: [],
      mergedCount: 0,
      totalCount: 0,
    })

    expect(parsed.success).toBe(true)
  })

  it('rejects an invalid MilestoneTicketGroup payload with formatted issues', () => {
    const parsed = parseMilestoneTicketGroup({ code: '' })

    expect(parsed.success).toBe(false)
  })
})
