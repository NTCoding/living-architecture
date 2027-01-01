import { describe, expect, it } from 'vitest'
import { ATTENTION_DEEP_LINK_SCREENS, ATTENTION_ITEM_KINDS } from './attention-item'

describe('ATTENTION_ITEM_KINDS', () => {
  it('lists the 7 kinds from suspended execution to change request', () => {
    expect(ATTENTION_ITEM_KINDS).toStrictEqual([
      'execution-suspended',
      'execution-failed',
      'execution-anomaly',
      'prd-agent-reply',
      'stage-questions-ready',
      'stage-approval-ready',
      'change-request-ready-for-review',
    ])
  })
})

describe('ATTENTION_DEEP_LINK_SCREENS', () => {
  it('lists the 3 screens that an attention item links to', () => {
    expect(ATTENTION_DEEP_LINK_SCREENS).toStrictEqual([
      'execution',
      'planning-workspace',
      'planning-board',
    ])
  })
})
