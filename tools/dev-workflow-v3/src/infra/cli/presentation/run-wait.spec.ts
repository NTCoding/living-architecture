import { describe, expect, it } from 'vitest'
import { formatPrompt, formatWait, formatWaysToReply } from './run-wait'

const plan = {
  waitsFor: 'plan',
  text: '### 1. Do it',
  replies: ['approve', 'change'],
  refusal: null,
} as const

describe('formatWait', () => {
  it('shows the text under its heading', () => {
    expect(formatWait(plan)).toBe('\nThe plan waits for you:\n\n### 1. Do it\n')
  })

  it.each([
    ['question', 'An agent has a question for you:'],
    ['stopped', 'An agent stopped before its work was done:'],
    ['responses', 'The responses to the feedback wait for you:'],
  ] as const)('introduces a wait for %s', (waitsFor, heading) => {
    expect(formatWait({ ...plan, waitsFor })).toContain(heading)
  })
})

describe('formatPrompt', () => {
  it.each([
    [['approve', 'change'], 'Type approve or describe what has to change.'],
    [['continue', 'answer'], 'Type continue or tell the agent what to do.'],
    [['answer', 'change'], 'Type your answer.'],
    [['change'], 'Describe what you decide.'],
  ] as const)('asks for one of the replies %j', (replies, instruction) => {
    expect(formatPrompt({ replies })).toContain(instruction)
  })

  it('explains how to leave the run waiting', () => {
    expect(formatPrompt(plan)).toContain('Press Enter to leave the run waiting.')
  })
})

describe('formatWaysToReply', () => {
  it.each([
    ['approve', 'pnpm factory resume 600 --approve'],
    ['change', 'pnpm factory resume 600 --changes "what has to change"'],
    ['answer', 'pnpm factory resume 600 --answer "your answer"'],
    ['continue', 'Continue:             pnpm factory resume 600'],
  ] as const)('shows the command to %s', (reply, command) => {
    expect(formatWaysToReply({ ...plan, replies: [reply] }, 600)).toContain(command)
  })

  it('leaves out a reply that does not fit', () => {
    expect(formatWaysToReply(plan, 600)).not.toContain('--answer')
  })

  it('offers a conversation in the terminal', () => {
    expect(formatWaysToReply(plan, 600)).toContain('pnpm factory chat 600')
  })

  it('starts with why the last reply was refused', () => {
    const refused = { ...plan, refusal: 'The run waits for a decision on the plan.' }

    expect(formatWaysToReply(refused, 600)).toMatch(/^The run waits for a decision on the plan\./)
  })
})
