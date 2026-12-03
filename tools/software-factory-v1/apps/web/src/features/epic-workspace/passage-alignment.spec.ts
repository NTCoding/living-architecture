import { describe, expect, it, vi } from 'vitest'
import {
  arePlateMeasurementsEqual,
  type AlignedPlatePlacement,
  plateLayerHeight,
  plateTop,
  readPassageTops,
  readPlateHeights,
  readPlateLayerTop,
  readRenderedHeight,
  resolveAlignedPlateTops,
  revealInWorkspaceSeat,
  revealScrollTop,
} from './passage-alignment'

interface BoxGeometry {
  readonly top: number
  readonly height: number
}

const COLLAPSED_PLATE_HEIGHT = 63

function stubGeometry(element: Element, geometry: BoxGeometry): void {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({ top: geometry.top, height: geometry.height }),
  })
}

function placement(overrides: Partial<AlignedPlatePlacement> = {}): AlignedPlatePlacement {
  return {
    id: 'T-01',
    passageTop: 300,
    height: COLLAPSED_PLATE_HEIGHT,
    ...overrides,
  }
}

describe('comment plate alignment', () => {
  it('sits each plate level with the passage it is about', () => {
    const tops = resolveAlignedPlateTops(
      [placement({ id: 'T-01', passageTop: 300 }), placement({ id: 'T-02', passageTop: 640 })],
      44,
    )

    expect(tops).toStrictEqual({ 'T-01': 300, 'T-02': 640 })
  })

  it('stacks plates in the order of their passages, not the order they are handed over', () => {
    const tops = resolveAlignedPlateTops(
      [placement({ id: 'T-02', passageTop: 640 }), placement({ id: 'T-01', passageTop: 300 })],
      44,
    )

    expect(tops).toStrictEqual({ 'T-01': 300, 'T-02': 640 })
  })

  it('slides a plate down rather than covering the plate above it', () => {
    const tops = resolveAlignedPlateTops(
      [placement({ id: 'T-01', passageTop: 300 }), placement({ id: 'T-02', passageTop: 320 })],
      44,
    )

    expect(plateTop(tops, 'T-02')).toBe(300 + COLLAPSED_PLATE_HEIGHT + 14)
  })

  it('drops a second plate by the height of the plate above it', () => {
    const tops = resolveAlignedPlateTops(
      [
        placement({ id: 'T-01', passageTop: 300, height: 200 }),
        placement({ id: 'T-02', passageTop: 320 }),
      ],
      44,
    )

    expect(plateTop(tops, 'T-02')).toBe(514)
  })

  it('puts a plate with no passage under the plate above it, starting below the margin header', () => {
    const tops = resolveAlignedPlateTops(
      [
        placement({ id: 'draft-thread', passageTop: undefined }),
        placement({ id: 'T-02', passageTop: undefined }),
      ],
      44,
    )

    expect(tops).toStrictEqual({ 'draft-thread': 44, 'T-02': 121 })
  })

  it('puts a plate with no passage on a long document under the passages above it', () => {
    const tops = resolveAlignedPlateTops(
      [
        placement({ id: 'T-01', passageTop: 300 }),
        placement({ id: 'T-02', passageTop: undefined }),
      ],
      44,
    )

    expect(plateTop(tops, 'T-02')).toBe(377)
  })

  it('has no top for a plate it was never given', () => {
    expect(plateTop({}, 'T-99')).toBeUndefined()
  })

  it('reads a plate top back out of the resolved tops', () => {
    expect(plateTop({ 'T-01': 300 }, 'T-01')).toBe(300)
  })

  it('gives the plate column the height of its lowest plate plus one gap', () => {
    const height = plateLayerHeight({ 'T-01': 300, 'T-02': 500 }, { 'T-01': 63, 'T-02': 120 })

    expect(height).toBe(634)
  })

  it('counts a plate that has not been measured yet as no height at all', () => {
    expect(plateLayerHeight({ 'T-01': 300 }, {})).toBe(314)
  })

  it('leaves the plate column with no height when there is no plate in it', () => {
    expect(plateLayerHeight({}, {})).toBe(0)
  })

  it('compares two sets of plate measurements by their numbers, not their identity', () => {
    expect(arePlateMeasurementsEqual({ 'T-01': 300 }, { 'T-01': 300 })).toBe(true)
    expect(arePlateMeasurementsEqual({ 'T-01': 300 }, { 'T-01': 301 })).toBe(false)
    expect(arePlateMeasurementsEqual({ 'T-01': 300 }, { 'T-02': 300 })).toBe(false)
    expect(arePlateMeasurementsEqual({}, { 'T-01': 300 })).toBe(false)
  })

  it('never records a plate whose id was stripped before it could be read', () => {
    const margin = document.createElement('aside')
    Object.defineProperty(margin, 'querySelectorAll', {
      value: () => [document.createElement('div')],
    })

    expect(readPlateHeights(margin)).toStrictEqual({})
  })

  it('never records a passage whose thread id was stripped before it could be read', () => {
    const editor = document.createElement('div')
    Object.defineProperty(editor, 'querySelectorAll', {
      value: () => [document.createElement('span')],
    })

    expect(readPassageTops(editor)).toStrictEqual({})
  })

  it('reads the rendered height of every plate in the margin', () => {
    const margin = document.createElement('aside')
    const first = document.createElement('div')
    first.setAttribute('data-plate-id', 'T-01')
    stubGeometry(first, { top: 200, height: 63 })
    const second = document.createElement('div')
    second.setAttribute('data-plate-id', 'T-02')
    stubGeometry(second, { top: 280, height: 120 })
    const unlabelled = document.createElement('div')
    margin.append(first, unlabelled, second)

    expect(readPlateHeights(margin)).toStrictEqual({ 'T-01': 63, 'T-02': 120 })
  })

  it('reads the window top of every highlighted passage in the document, one entry per comment', () => {
    const editor = document.createElement('div')
    const first = document.createElement('span')
    first.setAttribute('data-thread-ids', 'T-01 T-08')
    stubGeometry(first, { top: 400, height: 23 })
    const second = document.createElement('span')
    second.setAttribute('data-thread-ids', 'T-02')
    stubGeometry(second, { top: 700, height: 46 })
    const decorationWithoutThread = document.createElement('span')
    decorationWithoutThread.setAttribute('data-thread-decoration', 'true')
    editor.append(first, decorationWithoutThread, second)

    expect(readPassageTops(editor)).toStrictEqual({ 'T-01': 400, 'T-08': 400, 'T-02': 700 })
  })

  it('measures a passage and the plate layer in the same window, so the page cannot move them', () => {
    const passage = document.createElement('span')
    stubGeometry(passage, { top: 210, height: 37 })
    const plateLayer = document.createElement('div')
    stubGeometry(plateLayer, { top: 96, height: 500 })
    const spin = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(0)

    const unscrolled = passage.getBoundingClientRect().top - readPlateLayerTop(plateLayer)
    spin.mockReturnValue(960)

    expect(passage.getBoundingClientRect().top - readPlateLayerTop(plateLayer)).toBe(unscrolled)
    expect(readRenderedHeight(passage)).toBe(37)

    spin.mockRestore()
  })

  it('reads the plate layer top in the window, without backing out a scroll the margin no longer has', () => {
    const plateLayer = document.createElement('div')
    stubGeometry(plateLayer, { top: 96, height: 500 })
    Object.defineProperty(plateLayer, 'scrollTop', { configurable: true, value: 200 })

    expect(readPlateLayerTop(plateLayer)).toBe(96)
  })

  it('leaves a plate level with its passage when the one scroll seat scrolls them both', () => {
    const seat = document.createElement('div')
    const editor = document.createElement('div')
    const passage = document.createElement('span')
    passage.setAttribute('data-thread-ids', 'T-01')
    editor.append(passage)
    const plateLayer = document.createElement('div')
    seat.append(editor, plateLayer)
    // The page itself never scrolls: the seat inside it does, so its offset has no say at all.
    const spin = vi.spyOn(window, 'scrollY', 'get').mockReturnValue(0)

    function resolvedPlateTop(): number {
      const passageWindowTop = readPassageTops(editor)['T-01'] ?? Number.NaN
      const aligned = resolveAlignedPlateTops(
        [placement({ passageTop: passageWindowTop - readPlateLayerTop(plateLayer) })],
        44,
      )
      return plateTop(aligned, 'T-01') ?? Number.NaN
    }

    stubGeometry(passage, { top: 600, height: 23 })
    stubGeometry(plateLayer, { top: 96, height: 500 })
    const levelWithPassage = resolvedPlateTop()

    // The reader scrolls the one seat by 240: the passage and the plate layer both rise that far in
    // the window, so the difference between them — which is what places the plate — holds still.
    const scrolledBy = 240
    Object.defineProperty(seat, 'scrollTop', { configurable: true, value: scrolledBy })
    stubGeometry(passage, { top: 600 - scrolledBy, height: 23 })
    stubGeometry(plateLayer, { top: 96 - scrolledBy, height: 500 })

    expect(levelWithPassage).toBe(600 - 96)
    expect(resolvedPlateTop()).toBe(levelWithPassage)

    spin.mockRestore()
  })

  it('keeps passage and plate layer tops invariant across scrolls inside a workspace row', () => {
    const row = document.createElement('div')
    row.setAttribute('data-workspace-row', '')
    const editor = document.createElement('div')
    const passage = document.createElement('span')
    passage.setAttribute('data-thread-ids', 'T-01')
    editor.append(passage)
    const plateLayer = document.createElement('div')
    row.append(editor, plateLayer)

    stubGeometry(row, { top: 70, height: 1200 })
    stubGeometry(passage, { top: 600, height: 23 })
    stubGeometry(plateLayer, { top: 150, height: 500 })
    const initialPassageTop = readPassageTops(editor)['T-01']
    const initialLayerTop = readPlateLayerTop(plateLayer)

    const scrolledBy = 240
    stubGeometry(row, { top: 70 - scrolledBy, height: 1200 })
    stubGeometry(passage, { top: 600 - scrolledBy, height: 23 })
    stubGeometry(plateLayer, { top: 150 - scrolledBy, height: 500 })

    expect(initialPassageTop).toBe(530)
    expect(initialLayerTop).toBe(80)
    expect(readPassageTops(editor)['T-01']).toBe(initialPassageTop)
    expect(readPlateLayerTop(plateLayer)).toBe(initialLayerTop)
  })
})

describe('revealing a passage or a plate in the one scroll seat', () => {
  it('brings the head of a target that starts below the fold to the top of the seat', () => {
    expect(
      revealScrollTop({
        targetTop: 900,
        targetHeight: 63,
        seatTop: 100,
        seatHeight: 800,
        seatScrollTop: 0,
      }),
    ).toBe(788)
  })

  it('leaves the seat where it is for a target the reader can already read in full', () => {
    expect(
      revealScrollTop({
        targetTop: 150,
        targetHeight: 600,
        seatTop: 100,
        seatHeight: 800,
        seatScrollTop: 240,
      }),
    ).toBe(240)
  })

  it('never asks for a scroll above the head of the seat', () => {
    expect(
      revealScrollTop({
        targetTop: 40,
        targetHeight: 63,
        seatTop: 100,
        seatHeight: 800,
        seatScrollTop: 12,
      }),
    ).toBe(0)
  })

  it('moves the workspace scroll seat, which is the only thing either direction of a thread scrolls', () => {
    const seat = document.createElement('main')
    seat.setAttribute('data-workspace-scroll', '')
    const plate = document.createElement('div')
    seat.append(plate)
    const requested: ScrollToOptions[] = []
    Object.defineProperty(seat, 'scrollTo', {
      configurable: true,
      value: (options: ScrollToOptions) => requested.push(options),
    })
    Object.defineProperty(seat, 'clientHeight', { configurable: true, value: 800 })
    Object.defineProperty(seat, 'scrollTop', { configurable: true, value: 0 })
    stubGeometry(seat, { top: 100, height: 800 })
    stubGeometry(plate, { top: 900, height: 63 })

    expect(revealInWorkspaceSeat(plate)).toBe(true)
    expect(requested).toStrictEqual([{ top: 788, behavior: 'smooth' }])
  })

  it('says when a target is not inside a workspace scroll seat at all', () => {
    const loose = document.createElement('div')

    expect(revealInWorkspaceSeat(loose)).toBe(false)
  })
})
