import { afterEach, describe, expect, it, vi } from 'vitest'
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

function resolvedPlateTop(editor: HTMLElement, plateLayer: HTMLElement): number | undefined {
  const passageWindowTop = readPassageTops(editor)['T-01'] ?? Number.NaN
  const tops = resolveAlignedPlateTops(
    [placement({ passageTop: passageWindowTop - readPlateLayerTop(plateLayer) })],
    44,
  )
  return plateTop(tops, 'T-01')
}

interface WorkspaceRow {
  readonly editor: HTMLElement
  readonly plateLayer: HTMLElement
  readonly scrollBy: (distance: number) => void
}

function workspaceRow(): WorkspaceRow {
  const row = document.createElement('div')
  row.setAttribute('data-workspace-row', '')
  const editor = document.createElement('div')
  const passage = document.createElement('span')
  passage.setAttribute('data-thread-ids', 'T-01')
  editor.append(passage)
  const plateLayer = document.createElement('div')
  row.append(editor, plateLayer)

  function scrollBy(distance: number): void {
    stubGeometry(row, { top: 70 - distance, height: 1200 })
    stubGeometry(passage, { top: 600 - distance, height: 23 })
    stubGeometry(plateLayer, { top: 150 - distance, height: 500 })
  }

  scrollBy(0)
  return { editor, plateLayer, scrollBy }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('resolveAlignedPlateTops', () => {
  it('sits each plate level with the passage it is about', () => {
    const tops = resolveAlignedPlateTops(
      [placement({ id: 'T-01', passageTop: 300 }), placement({ id: 'T-02', passageTop: 640 })],
      44,
    )

    expect(tops).toStrictEqual({ 'T-01': 300, 'T-02': 640 })
  })

  it('stacks plates in the order of their passages rather than the order they are given in', () => {
    const tops = resolveAlignedPlateTops(
      [placement({ id: 'T-02', passageTop: 640 }), placement({ id: 'T-01', passageTop: 300 })],
      44,
    )

    expect(tops).toStrictEqual({ 'T-01': 300, 'T-02': 640 })
  })

  it('moves a plate 14px below the plate that would cover it', () => {
    const tops = resolveAlignedPlateTops(
      [placement({ id: 'T-01', passageTop: 300 }), placement({ id: 'T-02', passageTop: 320 })],
      44,
    )

    expect(plateTop(tops, 'T-02')).toBe(300 + COLLAPSED_PLATE_HEIGHT + 14)
  })

  it('moves a plate below the full height of a taller plate above it', () => {
    const tops = resolveAlignedPlateTops(
      [
        placement({ id: 'T-01', passageTop: 300, height: 200 }),
        placement({ id: 'T-02', passageTop: 320 }),
      ],
      44,
    )

    expect(plateTop(tops, 'T-02')).toBe(514)
  })

  it('stacks plates that have no passage from the top of the margin down', () => {
    const tops = resolveAlignedPlateTops(
      [
        placement({ id: 'draft-thread', passageTop: undefined }),
        placement({ id: 'T-02', passageTop: undefined }),
      ],
      44,
    )

    expect(tops).toStrictEqual({ 'draft-thread': 44, 'T-02': 121 })
  })

  it('stacks a plate that has no passage below the plates that have one', () => {
    const tops = resolveAlignedPlateTops(
      [
        placement({ id: 'T-01', passageTop: 300 }),
        placement({ id: 'T-02', passageTop: undefined }),
      ],
      44,
    )

    expect(plateTop(tops, 'T-02')).toBe(377)
  })

  it('keeps the active plate beside its passage and moves the plates above it up', () => {
    expect(
      resolveAlignedPlateTops(
        [
          { id: 'T-01', passageTop: 300, height: 60 },
          { id: 'T-02', passageTop: 320, height: 60 },
        ],
        0,
        'T-02',
      ),
    ).toStrictEqual({ 'T-01': 246, 'T-02': 320 })
  })

  it('leaves room at the top of the margin for every plate above the active one', () => {
    expect(
      resolveAlignedPlateTops(
        [
          { id: 'T-01', passageTop: 20, height: 60 },
          { id: 'T-02', passageTop: 30, height: 60 },
        ],
        0,
        'T-02',
      ),
    ).toStrictEqual({ 'T-01': 0, 'T-02': 74 })
  })

  it('keeps a plate level with its passage after the page scrolls by 240px', () => {
    const editor = document.createElement('div')
    const passage = document.createElement('span')
    passage.setAttribute('data-thread-ids', 'T-01')
    editor.append(passage)
    const plateLayer = document.createElement('div')

    stubGeometry(passage, { top: 600, height: 23 })
    stubGeometry(plateLayer, { top: 96, height: 500 })
    const topBeforeTheScroll = resolvedPlateTop(editor, plateLayer)
    stubGeometry(passage, { top: 360, height: 23 })
    stubGeometry(plateLayer, { top: -144, height: 500 })

    expect(topBeforeTheScroll).toBe(504)
    expect(resolvedPlateTop(editor, plateLayer)).toBe(504)
  })
})

describe('plateTop', () => {
  it('returns the resolved top of a plate', () => {
    expect(plateTop({ 'T-01': 300 }, 'T-01')).toBe(300)
  })

  it('returns undefined for a plate that has no resolved top', () => {
    expect(plateTop({}, 'T-99')).toBeUndefined()
  })
})

describe('plateLayerHeight', () => {
  it('returns the bottom of the lowest plate plus one gap of 14px', () => {
    const height = plateLayerHeight({ 'T-01': 300, 'T-02': 500 }, { 'T-01': 63, 'T-02': 120 })

    expect(height).toBe(634)
  })

  it('counts a plate that has not been measured yet as 0px high', () => {
    expect(plateLayerHeight({ 'T-01': 300 }, {})).toBe(314)
  })

  it('returns 0 when there is no plate', () => {
    expect(plateLayerHeight({}, {})).toBe(0)
  })
})

describe('arePlateMeasurementsEqual', () => {
  it('returns true for two sets with the same measurements', () => {
    expect(arePlateMeasurementsEqual({ 'T-01': 300 }, { 'T-01': 300 })).toBe(true)
  })

  it('returns false when a measurement differs', () => {
    expect(arePlateMeasurementsEqual({ 'T-01': 300 }, { 'T-01': 301 })).toBe(false)
  })

  it('returns false when the plates differ', () => {
    expect(arePlateMeasurementsEqual({ 'T-01': 300 }, { 'T-02': 300 })).toBe(false)
  })

  it('returns false when a plate was added', () => {
    expect(arePlateMeasurementsEqual({}, { 'T-01': 300 })).toBe(false)
  })
})

describe('readPlateHeights', () => {
  it('returns the rendered height of every plate in the margin', () => {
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

  it('leaves out a plate that has no id', () => {
    const margin = document.createElement('aside')
    Object.defineProperty(margin, 'querySelectorAll', {
      value: () => [document.createElement('div')],
    })

    expect(readPlateHeights(margin)).toStrictEqual({})
  })
})

describe('readPassageTops', () => {
  it('returns the window top of a passage once per comment on it', () => {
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

  it('leaves out a passage that has no thread id', () => {
    const editor = document.createElement('div')
    Object.defineProperty(editor, 'querySelectorAll', {
      value: () => [document.createElement('span')],
    })

    expect(readPassageTops(editor)).toStrictEqual({})
  })

  it('returns the same top of a passage in a workspace row after the row scrolls', () => {
    const { editor, scrollBy } = workspaceRow()
    const topBeforeTheScroll = readPassageTops(editor)['T-01']

    scrollBy(240)

    expect(topBeforeTheScroll).toBe(530)
    expect(readPassageTops(editor)['T-01']).toBe(530)
  })
})

describe('readPlateLayerTop', () => {
  it('returns the window top of the plate layer without its own scroll offset', () => {
    const plateLayer = document.createElement('div')
    stubGeometry(plateLayer, { top: 96, height: 500 })
    Object.defineProperty(plateLayer, 'scrollTop', { configurable: true, value: 200 })

    expect(readPlateLayerTop(plateLayer)).toBe(96)
  })

  it('returns the same top after the window scrolls', () => {
    const plateLayer = document.createElement('div')
    stubGeometry(plateLayer, { top: 96, height: 500 })
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(960)

    expect(readPlateLayerTop(plateLayer)).toBe(96)
  })

  it('returns the same top of a plate layer in a workspace row after the row scrolls', () => {
    const { plateLayer, scrollBy } = workspaceRow()
    const topBeforeTheScroll = readPlateLayerTop(plateLayer)

    scrollBy(240)

    expect(topBeforeTheScroll).toBe(80)
    expect(readPlateLayerTop(plateLayer)).toBe(80)
  })
})

describe('readRenderedHeight', () => {
  it('returns the height the element is drawn at', () => {
    const passage = document.createElement('span')
    stubGeometry(passage, { top: 210, height: 37 })

    expect(readRenderedHeight(passage)).toBe(37)
  })
})

describe('revealScrollTop', () => {
  it('returns the scroll that puts the top of a target below the fold at the top of the seat', () => {
    expect(
      revealScrollTop({
        targetTop: 900,
        targetHeight: 63,
        seatTop: 100,
        seatHeight: 800,
        seatScrollTop: 0,
        coveredHeight: 0,
      }),
    ).toBe(800)
  })

  it('returns the current scroll for a target the reader already sees in full', () => {
    expect(
      revealScrollTop({
        targetTop: 150,
        targetHeight: 600,
        seatTop: 100,
        seatHeight: 800,
        seatScrollTop: 240,
        coveredHeight: 0,
      }),
    ).toBe(240)
  })

  it('returns 0 for a target above the head of the seat', () => {
    expect(
      revealScrollTop({
        targetTop: 40,
        targetHeight: 63,
        seatTop: 100,
        seatHeight: 800,
        seatScrollTop: 12,
        coveredHeight: 0,
      }),
    ).toBe(0)
  })

  it('scrolls a target out from under the bar that covers the head of the seat', () => {
    expect(
      revealScrollTop({
        targetTop: 140,
        targetHeight: 63,
        seatTop: 100,
        seatHeight: 800,
        seatScrollTop: 240,
        coveredHeight: 70,
      }),
    ).toBe(210)
  })
})

describe('revealInWorkspaceSeat', () => {
  it('scrolls the workspace scroll seat to a target that is off the screen', () => {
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
    expect(requested).toStrictEqual([{ top: 800, behavior: 'smooth' }])
  })

  it('returns false for a target outside a workspace scroll seat', () => {
    const loose = document.createElement('div')

    expect(revealInWorkspaceSeat(loose)).toBe(false)
  })
})
