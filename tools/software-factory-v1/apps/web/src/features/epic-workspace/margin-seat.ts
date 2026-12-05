const STAGE_RAIL_TRACK = 210
const ROW_TRACK_GAPS = 39
const MARGIN_SEAT = 344
const PROSE_MINIMUM_MEASURE = 400

/**
 * The narrowest row that can keep the stage rail, the prose measure and the comment margin's seat
 * at once. Below it the margin gives its seat back, so the prose is never squeezed under 400px to
 * keep a lane beside it. The four parts are the tracks the row actually lays out, so the guard
 * moves with the seat instead of guessing at it.
 */
const MINIMUM_ROW_WIDTH = STAGE_RAIL_TRACK + ROW_TRACK_GAPS + MARGIN_SEAT + PROSE_MINIMUM_MEASURE

/**
 * @riviere-role ui-component
 * A row that has not been measured yet is given the margin: the seat is the layout the workspace
 * was designed for, and the first measurement closes it if the window is too narrow for it.
 */
export function marginFitsRow(rowWidth: number | undefined): boolean {
  return rowWidth === undefined || rowWidth >= MINIMUM_ROW_WIDTH
}
