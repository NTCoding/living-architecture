import { describe, expect, it } from 'vitest'
import { standInThinkingAt } from './stage-work'

describe('standInThinkingAt', () => {
  it('has not thought long enough when it starts to think', () => {
    expect(standInThinkingAt(0).hasThoughtLongEnough('an epic:a stage:first look')).toBe(false)
  })

  it('has not thought long enough when no time passed since the first look', () => {
    standInThinkingAt(0).hasThoughtLongEnough('an epic:a stage:second look')

    expect(standInThinkingAt(0).hasThoughtLongEnough('an epic:a stage:second look')).toBe(false)
  })

  it('has thought long enough four seconds after the first look', () => {
    standInThinkingAt(0).hasThoughtLongEnough('an epic:a stage:later look')

    expect(standInThinkingAt(4000).hasThoughtLongEnough('an epic:a stage:later look')).toBe(true)
  })
})
