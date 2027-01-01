const STAGES_WIDTH = 216
const COMMENTS_WIDTH = 320
const GAPS = 40
const NARROWEST_DOCUMENT = 480

/**
 * Whether the comments fit beside the document. In a narrow window they close, so the document
 * keeps lines that are long enough to read.
 * @riviere-role ui-component
 */
export function marginFitsRow(rowWidth: number | undefined): boolean {
  return (
    rowWidth === undefined || rowWidth >= STAGES_WIDTH + COMMENTS_WIDTH + GAPS + NARROWEST_DOCUMENT
  )
}
