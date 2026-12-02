/** @riviere-role ui-component */
export interface AlignedPlatePlacement {
  readonly id: string
  readonly passageTop: number | undefined
  readonly height: number
}

const PLATE_GAP = 14

function readingOrderTop(placement: AlignedPlatePlacement): number {
  return placement.passageTop ?? Number.POSITIVE_INFINITY
}

/**
 * @riviere-role ui-component
 * A plate never covers the plate above it. Two passages a few lines apart would otherwise land two
 * cards on the same spot, so the lower plate slides down and both stay readable.
 */
export function resolveAlignedPlateTops(
  placements: readonly AlignedPlatePlacement[],
  firstPlateTop: number,
): Readonly<Record<string, number>> {
  const inReadingOrder = [...placements].sort(
    (left, right) => readingOrderTop(left) - readingOrderTop(right),
  )
  const resolved = inReadingOrder.reduce<{
    readonly tops: Readonly<Record<string, number>>
    readonly nextFreeTop: number
  }>(
    (state, placement) => {
      const top = Math.max(placement.passageTop ?? firstPlateTop, state.nextFreeTop)
      return {
        tops: { ...state.tops, [placement.id]: top },
        nextFreeTop: top + placement.height + PLATE_GAP,
      }
    },
    { tops: {}, nextFreeTop: firstPlateTop },
  )
  return resolved.tops
}

/**
 * @riviere-role ui-component
 * A plate has a top only once its passage and its own height have been measured, and a plate the
 * margin drew before it was measured has none. Saying so in the return type keeps the margin from
 * placing a plate at a top nobody resolved.
 */
export function plateTop(
  tops: Readonly<Record<string, number>>,
  plateId: string,
): number | undefined {
  return tops[plateId]
}

/**
 * @riviere-role ui-component
 * The plates are placed by hand, so nothing gives their column a height of its own. The comment
 * margin asks for it explicitly: that height is what lets the column scroll inside its seat
 * instead of spilling the whole stack onto the page.
 */
export function plateLayerHeight(
  tops: Readonly<Record<string, number>>,
  heights: Readonly<Record<string, number>>,
): number {
  const bottoms = Object.entries(tops).map(([plateId, top]) => top + (heights[plateId] ?? 0))
  if (bottoms.length === 0) {
    return 0
  }
  return Math.max(...bottoms) + PLATE_GAP
}

/** @riviere-role ui-component */
export function arePlateMeasurementsEqual(
  left: Readonly<Record<string, number>>,
  right: Readonly<Record<string, number>>,
): boolean {
  const leftKeys = Object.keys(left)
  return (
    leftKeys.length === Object.keys(right).length &&
    leftKeys.every((key) => left[key] === right[key])
  )
}

/** @riviere-role ui-component */
export function readPlateHeights(plateContainer: HTMLElement): Readonly<Record<string, number>> {
  const heights: Record<string, number> = {}
  for (const element of plateContainer.querySelectorAll('[data-plate-id]')) {
    const plateId = element.getAttribute('data-plate-id')
    if (plateId !== null) {
      heights[plateId] = element.getBoundingClientRect().height
    }
  }
  return heights
}

/**
 * @riviere-role ui-component
 * A passage is measured where it sits in the window, not where it sits in the page. The document
 * column scrolls inside its own row of the shell, so the page never scrolls and a page coordinate
 * would hold still while the passage moved; a window coordinate moves with the passage, and the
 * caller reports it again on every scroll of whatever container is doing the scrolling.
 */
export function readPassageTops(editorDom: HTMLElement): Readonly<Record<string, number>> {
  const tops: Record<string, number> = {}
  for (const element of editorDom.querySelectorAll('[data-thread-id]')) {
    const threadId = element.getAttribute('data-thread-id')
    if (threadId !== null) {
      tops[threadId] = element.getBoundingClientRect().top
    }
  }
  return tops
}

/**
 * @riviere-role ui-component
 * The top of the plate layer, which is the head of the margin's own scrolling seat. Backing out the
 * seat's scroll keeps the layer in the seat's content coordinates: scrolling the seat moves the
 * layer and this measurement together, so a plate keeps the place it was given while the threads
 * scroll under it.
 */
export function readPlateLayerTop(plateViewport: HTMLElement): number {
  return plateViewport.getBoundingClientRect().top - plateViewport.scrollTop
}

/** @riviere-role ui-component */
export function readRenderedHeight(element: Element): number {
  return element.getBoundingClientRect().height
}
