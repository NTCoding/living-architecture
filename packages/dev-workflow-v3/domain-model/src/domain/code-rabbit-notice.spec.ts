import { describe, expect, it } from 'vitest'
import { CodeRabbitNotice } from './code-rabbit-notice'

function noticeOf(state: string, description: string | null): CodeRabbitNotice | null {
  return CodeRabbitNotice.parseIfGiven([
    { context: 'continuous-integration', state: 'success', description: 'Review skipped' },
    { context: 'CodeRabbit', state, description },
  ])
}

describe('CodeRabbitNotice', () => {
  it.each([
    ['success', 'Review completed', 'reviewed'],
    ['success', 'Review approved', 'reviewed'],
    ['success', null, 'reviewed'],
    ['success', 'Review rate limited', 'rate-limited'],
    ['success', 'Review skipped: 1528 files exceed the limit of 100', 'skipped'],
    ['success', 'Review paused', 'skipped'],
    ['pending', 'Review in progress', 'not-reviewed'],
    ['failure', 'Review failed', 'not-reviewed'],
  ])('reads a check with the state %s and the text "%s" as %s', (state, description, status) => {
    expect(noticeOf(state, description)?.status()).toBe(status)
  })

  it('is missing when CodeRabbit gave the commit no status', () => {
    expect(CodeRabbitNotice.parseIfGiven([])).toBeNull()
  })

  it.each([
    ['<!-- This is an auto-generated comment: rate limited by coderabbit.ai -->', 'rate-limited'],
    ['## Rate limit exceeded', 'rate-limited'],
    ['<!-- This is an auto-generated comment: skip review by coderabbit.ai -->', 'skipped'],
    ['## Reviews paused', 'skipped'],
    ['This change adds a rate limit to the API.', 'not-reviewed'],
  ])('reads the comment "%s" as %s', (body, status) => {
    expect(CodeRabbitNotice.fromComment(body).status()).toBe(status)
  })

  it.each([
    ['success', 'Review completed', true],
    ['success', 'Review rate limited', true],
    ['success', 'Review skipped', true],
    ['pending', 'Review in progress', false],
  ])(
    'knows whether work can go on after the check %s with the text "%s"',
    (state, description, approves) => {
      expect(noticeOf(state, description)?.approves()).toBe(approves)
    },
  )

  it.each([
    ['Review skipped: bot user not eligible for review', expect.stringContaining('bot user')],
    ['Review completed', null],
  ])('gives the reason for the check "%s"', (description, reason) => {
    expect(noticeOf('success', description)?.reason()).toStrictEqual(reason)
  })
})
