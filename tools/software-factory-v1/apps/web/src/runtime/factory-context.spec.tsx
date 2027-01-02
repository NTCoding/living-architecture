import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useFactoryRuntime } from './factory-context'

function OutsideRuntimeConsumer(): null {
  useFactoryRuntime()
  return null
}

describe('useFactoryRuntime', () => {
  it('throws when no FactoryClientProvider is around the view', () => {
    expect(() => render(<OutsideRuntimeConsumer />)).toThrow(
      'FactoryClientProvider is required around Living CAD views.',
    )
  })
})
