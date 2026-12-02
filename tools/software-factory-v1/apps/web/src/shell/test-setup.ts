import '@testing-library/jest-dom/vitest'

// jsdom lays nothing out, so a Range reports no geometry at all. ProseMirror's coordsAtPos asks a
// Range for its rects, so without these an in-editor affordance throws instead of measuring zero.
Range.prototype.getClientRects = function getClientRects(): DOMRectList {
  return document.documentElement.getClientRects()
}

Range.prototype.getBoundingClientRect = function getBoundingClientRect(): DOMRect {
  return document.documentElement.getBoundingClientRect()
}
