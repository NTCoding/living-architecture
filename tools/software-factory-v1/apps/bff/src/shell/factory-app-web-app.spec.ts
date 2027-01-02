import { describe, expect, it } from 'vitest'
import { openFactoryFixture } from './__fixtures__/factory-fixture'

describe('createFactoryApp web app route', () => {
  it('serves the built web app at the address of an epic', async () => {
    const { running } = await openFactoryFixture()

    const response = await running.app.request('/epics/software-factory-ux')

    expect(response.status).toBe(200)
    expect(await response.text()).toContain('factory')
  })
})
