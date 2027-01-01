import { screen, within, type BoundFunctions, type queries } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'

export class MissingWorkspaceElementError extends Error {
  constructor(label: string) {
    super(`Expected ${label} to be present`)
    this.name = 'MissingWorkspaceElementError'
  }
}

export function requiredElement<T extends Element>(
  element: T | null | undefined,
  label: string,
): T {
  if (element === undefined || element === null) {
    throw new MissingWorkspaceElementError(label)
  }
  return element
}

export const VISIBLE_MESSAGE_HEIGHT = 68
export const TRUNCATED_MESSAGE_HEIGHT = 400
export const ELEMENT_HEIGHT_DESCRIPTORS = (['scrollHeight', 'clientHeight'] as const).map(
  (name) => [name, Object.getOwnPropertyDescriptor(Element.prototype, name)] as const,
)

export function stubBox(element: Element, top: number, height: number): void {
  const rect = { top, height, bottom: top + height, left: 0, right: 256, width: 256, x: 0, y: top }
  Object.defineProperty(element, 'getBoundingClientRect', { configurable: true, value: () => rect })
}

export function stubMessageHeight(
  name: 'scrollHeight' | 'clientHeight',
  messageHeight: number,
): void {
  Object.defineProperty(Element.prototype, name, { configurable: true, get: () => messageHeight })
}

export function stubTruncatedMessages(): void {
  stubMessageHeight('scrollHeight', TRUNCATED_MESSAGE_HEIGHT)
  stubMessageHeight('clientHeight', VISIBLE_MESSAGE_HEIGHT)
}

export function marginSurface(): Element {
  return screen.getByRole('complementary', { name: 'Comments on the document' })
}

export function plateArea(): Element {
  const area = marginSurface().querySelector('[data-plate-area]')
  if (area === null) {
    throw new MissingWorkspaceElementError('the plate area of the margin')
  }
  return area
}

export function plateWrapper(plateId: string): Element {
  const wrapper = marginSurface().querySelector(`[data-plate-id="${plateId}"]`)
  if (wrapper === null) {
    throw new MissingWorkspaceElementError(`the wrapper of plate ${plateId}`)
  }
  return wrapper
}

export function plateFrame(plateId: string): Element {
  const frame = plateWrapper(plateId).firstElementChild
  if (frame === null) {
    throw new MissingWorkspaceElementError(`the frame of plate ${plateId}`)
  }
  return frame
}

export interface StubbedScrollSeat {
  readonly requests: ScrollToOptions[]
}

export function stubWorkspaceSeat(top: number, height: number): StubbedScrollSeat {
  const seat = document.querySelector('[data-workspace-scroll]')
  if (!(seat instanceof HTMLElement)) {
    throw new MissingWorkspaceElementError('the workspace scroll seat')
  }
  const requests: ScrollToOptions[] = []
  Object.defineProperty(seat, 'scrollTo', {
    configurable: true,
    value: (options: ScrollToOptions) => requests.push(options),
  })
  Object.defineProperty(seat, 'clientHeight', { configurable: true, value: height })
  Object.defineProperty(seat, 'scrollTop', { configurable: true, value: 0 })
  stubBox(seat, top, height)
  return { requests }
}

export function stubPlateHeights(heights: Readonly<Record<string, number>>): void {
  stubBox(plateArea(), 100, 800)
  for (const [plateId, height] of Object.entries(heights)) {
    stubBox(plateWrapper(plateId), 0, height)
  }
}

export type TestUser = ReturnType<typeof userEvent.setup>

export function threadCard(threadId: string): BoundFunctions<typeof queries> {
  return within(screen.getByTestId(`thread-card-${threadId}`))
}

export async function revealThread(user: TestUser, threadId: string): Promise<void> {
  await user.click(threadCard(threadId).getByRole('button', { expanded: false }))
}

export async function openFullThread(user: TestUser, threadId: string): Promise<void> {
  await revealThread(user, threadId)
  await user.click(threadCard(threadId).getByRole('button', { name: 'Open in full size' }))
}
