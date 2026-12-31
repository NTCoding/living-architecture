import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import {
  FOUR_HUNDRED_WORD_REPLY,
  PASSAGE,
  message,
  renderMargin,
  thread,
} from './__fixtures__/comment-thread-margin-fixtures'
import {
  ELEMENT_HEIGHT_DESCRIPTORS,
  marginSurface,
  plateArea,
  plateFrame,
  plateWrapper,
  revealThread,
  stubBox,
  stubPlateHeights,
  stubTruncatedMessages,
} from './__fixtures__/workspace-dom-fixtures'

afterEach(() => {
  for (const [name, descriptor] of ELEMENT_HEIGHT_DESCRIPTORS) {
    if (descriptor === undefined) Reflect.deleteProperty(Element.prototype, name)
    else Object.defineProperty(Element.prototype, name, descriptor)
  }
})

describe('CommentThreadsMargin plate positions', () => {
  it('sits a plate level with the passage it is about', async () => {
    const user = userEvent.setup()
    renderMargin({ passageTops: { 'T-01': 600 } })
    stubPlateHeights({ 'T-01': 63 })

    await revealThread(user, 'T-01')

    expect(plateWrapper('T-01')).toHaveStyle({ top: '500px' })
  })

  it('stacks a plate below the plate above it when their passages are too close', async () => {
    const user = userEvent.setup()
    renderMargin({
      threads: [thread({}), thread({ id: 'T-02' })],
      passageTops: { 'T-01': 300, 'T-02': 320 },
    })
    stubPlateHeights({ 'T-01': 63, 'T-02': 63 })

    await revealThread(user, 'T-01')

    expect(plateWrapper('T-01')).toHaveStyle({ top: '200px' })
    expect(plateWrapper('T-02')).toHaveStyle({ top: '277px' })
  })

  it('stacks the plate of a thread whose passage is gone below every other plate', async () => {
    const user = userEvent.setup()
    renderMargin({
      threads: [
        thread({}),
        thread({ id: 'T-02' }),
        thread({ id: 'T-03', anchorState: 'detached' }),
      ],
      passageTops: { 'T-01': 300, 'T-02': 320 },
    })
    stubPlateHeights({ 'T-01': 63, 'T-02': 63, 'T-03': 63 })

    await revealThread(user, 'T-01')

    expect(plateWrapper('T-03')).toHaveStyle({ top: '354px' })
  })

  it('puts the new thread plate at the head of the plate area', async () => {
    const user = userEvent.setup()
    renderMargin({ threads: [], draftAnchor: PASSAGE })
    stubPlateHeights({ 'draft-thread': 120 })

    await user.type(screen.getByLabelText('New comment body'), 'Tie the ruler to the flow node.')

    expect(plateWrapper('draft-thread')).toHaveStyle({ top: '14px' })
  })

  it('draws the plates in an area that has no scroll viewport of its own', () => {
    renderMargin({})

    expect(plateArea()).toHaveAttribute('data-plate-area', 'threads')
    expect(marginSurface().querySelector('[data-plate-viewport]')).toBeNull()
  })

  it('keeps a plate level with its passage when the workspace scrolls', async () => {
    const user = userEvent.setup()
    const margin = renderMargin({ passageTops: { 'T-01': 600 } })
    stubPlateHeights({ 'T-01': 63 })

    await revealThread(user, 'T-01')
    expect(plateWrapper('T-01')).toHaveStyle({ top: '500px' })

    stubBox(plateArea(), -140, 800)
    margin.rerenderPassageTops({ 'T-01': 360 })

    expect(plateWrapper('T-01')).toHaveStyle({ top: '500px' })
  })

  it('moves a plate down when the plate above it grows', async () => {
    const user = userEvent.setup()
    stubTruncatedMessages()
    renderMargin({
      threads: [
        thread({ messages: [message({ body: FOUR_HUNDRED_WORD_REPLY })] }),
        thread({ id: 'T-02' }),
      ],
      passageTops: { 'T-01': 300, 'T-02': 320 },
    })
    stubPlateHeights({ 'T-01': 63, 'T-02': 63 })

    await revealThread(user, 'T-01')
    expect(plateWrapper('T-02')).toHaveStyle({ top: '277px' })

    stubBox(plateFrame('T-01'), 200, 400)
    stubBox(plateWrapper('T-01'), 0, 400)
    await user.click(screen.getByRole('button', { name: 'Show the whole message M-01' }))

    expect(plateWrapper('T-02')).toHaveStyle({ top: '614px' })
  })
})
