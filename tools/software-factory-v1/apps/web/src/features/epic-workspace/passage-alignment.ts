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
 * margin asks for it explicitly: that height is what lets the plates stack past the end of the
 * document without being cut off by a seat they can no longer scroll inside.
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

function workspaceRowTop(element: HTMLElement): number {
  const row = element.closest('[data-workspace-row]')
  return row === null ? 0 : row.getBoundingClientRect().top
}

/** @riviere-role ui-component */
export function readPlateHeights(plateContainer: HTMLElement): Readonly<Record<string, number>> {
  const heights: Record<string, number> = {}
  for (const element of plateContainer.querySelectorAll('[data-plate-id]')) {
    const plateId = element.getAttribute('data-plate-id')
    if (plateId !== null) {
      heights[plateId] = Math.round(element.getBoundingClientRect().height)
    }
  }
  return heights
}

/**
 * @riviere-role ui-component
 * A passage is measured relative to its workspace row when mounted in one, and in window
 * coordinates otherwise. Both sit in the one scroll seat, so scrolling moves the two of them by the
 * same amount and the difference between them — which is what places a plate — does not change with
 * the scroll.
 */
export function readPassageTops(editorDom: HTMLElement): Readonly<Record<string, number>> {
  const origin = workspaceRowTop(editorDom)
  const tops: Record<string, number> = {}
  for (const element of editorDom.querySelectorAll('[data-thread-id]')) {
    const threadId = element.getAttribute('data-thread-id')
    if (threadId !== null && tops[threadId] === undefined) {
      tops[threadId] = Math.round(element.getBoundingClientRect().top - origin)
    }
  }
  return tops
}

/**
 * @riviere-role ui-component
 * The top of the plate layer in the same coordinates the passages are measured in. The margin has
 * no scroll of its own: the document and the margin ride in the shell's one scroll seat, so the
 * layer and the passages it is aligned to move together and their difference is what a plate is
 * placed by. Backing out a scroll here would count the same movement twice.
 */
export function readPlateLayerTop(plateLayer: HTMLElement): number {
  return Math.round(plateLayer.getBoundingClientRect().top - workspaceRowTop(plateLayer))
}

/** @riviere-role ui-component */
export function readRenderedHeight(element: Element): number {
  return element.getBoundingClientRect().height
}
