import { useLayoutEffect, useState } from 'react'

/**
 * @riviere-role ui-state-hook
 * The width of an element, measured again each time it changes. It is unknown until the element is on
 * the page.
 */
export function useElementWidth(element: HTMLElement | null): number | undefined {
  const [width, setWidth] = useState<number | undefined>(undefined)
  useLayoutEffect(() => {
    if (element === null) {
      return
    }
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setWidth(entry.contentRect.width)
      }
    })
    observer.observe(element)
    return () => {
      observer.disconnect()
    }
  }, [element])
  return width
}
