/**
 * The narrowest row that can keep the stage rail, the prose measure and the comment margin's seat
 * at once. Below it the margin gives its seat back, so the prose is never squeezed under 400px to
 * keep a lane beside it.
 */
const MINIMUM_ROW_WIDTH = 1160

/**
 * @riviere-role ui-component
 * A row that has not been measured yet is given the margin: the seat is the layout the workspace
 * was designed for, and the first measurement closes it if the window is too narrow for it.
 */
export function marginFitsRow(rowWidth: number | undefined): boolean {
  return rowWidth === undefined || rowWidth >= MINIMUM_ROW_WIDTH
}
