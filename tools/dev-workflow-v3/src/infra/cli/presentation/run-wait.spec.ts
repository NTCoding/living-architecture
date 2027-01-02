import { describe, expect, it } from 'vitest'
import { formatPrompt, formatWait, formatWaysToReply } from './run-wait'

const plan = {
  waitsFor: 'plan',
  text: '### 1. Do it',
  replies: ['approve', 'answer'],
} as const

describe('formatWait', () => {
  it('shows the text under its heading', () => {
    expect(formatWait(plan)).toBe('\nThe plan needs your approval:\n\n### 1. Do it\n')
  })

  it.each([
    ['question', 'An agent needs your decision:'],
    ['stopped', 'The run stopped before the work was done:'],
    ['responses', 'The responses to the review need your approval:'],
  ] as const)('introduces a wait for %s', (waitsFor, heading) => {
    expect(formatWait({ ...plan, waitsFor })).toContain(heading)
  })
})

describe('formatPrompt', () => {
  it.each([
    [['approve', 'answer'], 'Type approve, ask something or say what has to change.'],
    [['continue', 'answer'], 'Type continue, ask something or say what to do.'],
    [
      ['continue', 'skip', 'answer'],
      'Type continue, type skip to go on without it, or ask something.',
    ],
    [['answer'], 'Type your answer, or ask something first.'],
  ] as const)('asks for one of the replies %j', (replies, instruction) => {
    expect(formatPrompt({ replies })).toContain(instruction)
  })

  it('explains how to leave the run paused', () => {
    expect(formatPrompt(plan)).toContain('Press Enter to leave the run paused.')
  })
})

describe('formatWaysToReply', () => {
  it.each([
    ['approve', 'pnpm factory resume 600 --approve'],
    ['answer', 'pnpm factory resume 600 --answer "your words"'],
    ['skip', 'pnpm factory resume 600 --skip'],
    ['continue', 'Continue:             pnpm factory resume 600'],
  ] as const)('shows the command to %s', (reply, command) => {
    expect(formatWaysToReply({ ...plan, replies: [reply] }, 600)).toContain(command)
  })

  it('leaves out a reply that does not fit', () => {
    expect(formatWaysToReply(plan, 600)).not.toContain('--skip')
  })

  it('offers a conversation in the terminal', () => {
    expect(formatWaysToReply(plan, 600)).toContain('pnpm factory chat 600')
  })
})
