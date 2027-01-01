import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

configure({ asyncUtilTimeout: 10_000 })

// jsdom lays nothing out, so a Range reports no geometry at all. ProseMirror's coordsAtPos asks a
// Range for its rects, so without these an in-editor affordance throws instead of measuring zero.
Range.prototype.getClientRects = function getClientRects(): DOMRectList {
  return document.documentElement.getClientRects()
}

Range.prototype.getBoundingClientRect = function getBoundingClientRect(): DOMRect {
  return document.documentElement.getBoundingClientRect()
}

// jsdom reports no size changes at all, so a component that watches its own width must still mount.
// This observer says nothing; a spec that cares about a width installs its own in its place.
class SilentResizeObserver implements ResizeObserver {
  observe(): void {
    return undefined
  }

  unobserve(): void {
    return undefined
  }

  disconnect(): void {
    return undefined
  }
}

globalThis.ResizeObserver = globalThis.ResizeObserver ?? SilentResizeObserver

// jsdom moves no element, so the workspace's one scroll seat has no scrollTo to call. A spec that
// cares where the seat was asked to go installs its own in its place.
class StationaryScrollSeat {
  scrollTo(): void {
    return undefined
  }
}

if (typeof Element.prototype.scrollTo !== 'function') {
  Element.prototype.scrollTo = StationaryScrollSeat.prototype.scrollTo
}

/** The editor asks which element is under the mouse, and jsdom has no layout to answer that. */
Document.prototype.elementFromPoint = function elementFromPoint(): Element | null {
  return null
}
