import type { Page } from 'playwright'

export interface TextContrastViolation {
  readonly text: string
  readonly colour: string
  readonly background: string
  readonly ratio: number
  readonly fontSizePx: number
  readonly reason: 'below-minimum-contrast' | 'below-minimum-size'
}

export interface TextContrastMeasurement {
  readonly text: string
  readonly colour: string
  readonly background: string
  readonly ratio: number
  readonly fontSizePx: number
}

export interface TextContrastRules {
  readonly minimumContrast: number
  readonly minimumFontSizePx: number
}

export const LIVING_CAD_TEXT_CONTRAST_RULES: TextContrastRules = {
  minimumContrast: 4.5,
  minimumFontSizePx: 10.5,
}

interface ColourChannels {
  readonly r: number
  readonly g: number
  readonly b: number
  readonly a: number
}

function readTextContrast(): readonly TextContrastMeasurement[] {
  class ColourCanvasUnavailableError extends Error {
    constructor() {
      super('The browser gave no canvas to read colours with.')
      this.name = 'ColourCanvasUnavailableError'
    }
  }

  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const pixel = canvas.getContext('2d', { willReadFrequently: true })
  if (pixel === null) {
    throw new ColourCanvasUnavailableError()
  }

  const paintChannels = (value: string): ColourChannels => {
    pixel.clearRect(0, 0, 1, 1)
    pixel.fillStyle = value
    pixel.fillRect(0, 0, 1, 1)
    const [r = 0, g = 0, b = 0, alpha = 0] = pixel.getImageData(0, 0, 1, 1).data
    return { r, g, b, a: alpha / 255 }
  }

  const white: ColourChannels = { r: 255, g: 255, b: 255, a: 1 }

  const compositeOver = (front: ColourChannels, back: ColourChannels): ColourChannels => ({
    r: front.r * front.a + back.r * (1 - front.a),
    g: front.g * front.a + back.g * (1 - front.a),
    b: front.b * front.a + back.b * (1 - front.a),
    a: 1,
  })

  const backgroundLayers = (node: Element | null): readonly ColourChannels[] => {
    if (node === null) {
      return [white]
    }
    const inherited = backgroundLayers(node.parentElement)
    const own = paintChannels(getComputedStyle(node).backgroundColor)
    return own.a > 0 ? [...inherited, own] : inherited
  }

  const surfaceBehind = (element: Element): ColourChannels =>
    backgroundLayers(element).reduce(
      (accumulated, layer) => compositeOver(layer, accumulated),
      white,
    )

  const linearChannel = (channel: number): number => {
    const scaled = channel / 255
    return scaled <= 0.04045 ? scaled / 12.92 : Math.pow((scaled + 0.055) / 1.055, 2.4)
  }

  const luminance = (channels: ColourChannels): number =>
    0.2126 * linearChannel(channels.r) +
    0.7152 * linearChannel(channels.g) +
    0.0722 * linearChannel(channels.b)

  const contrastRatio = (foreground: ColourChannels, background: ColourChannels): number => {
    const first = luminance(foreground)
    const second = luminance(background)
    return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)
  }

  const ownText = (element: Element): string | undefined =>
    Array.from(element.childNodes)
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent)
      .filter((text): text is string => text !== null)
      .map((text) => text.trim())
      .find((text) => text.length > 0)

  const rendersOwnText = (element: Element): boolean => {
    const insideSvg = element.closest('svg') !== null
    const svgText = element.tagName.toLowerCase() === 'text'
    return insideSvg && !svgText ? false : ownText(element) !== undefined
  }

  const isVisible = (element: Element, style: CSSStyleDeclaration): boolean => {
    const box = element.getBoundingClientRect()
    return (
      style.display !== 'none' &&
      style.visibility !== 'hidden' &&
      Number(style.opacity) > 0 &&
      box.width > 0 &&
      box.height > 0
    )
  }

  const formatColour = (channels: ColourChannels): string =>
    `rgb(${String(Math.round(channels.r))}, ${String(Math.round(channels.g))}, ${String(Math.round(channels.b))})`

  const measure = (element: Element): readonly TextContrastMeasurement[] => {
    const text = ownText(element)
    const style = getComputedStyle(element)
    if (text === undefined || !isVisible(element, style)) {
      return []
    }
    const background = surfaceBehind(element)
    const declared = paintChannels(style.color)
    const foreground = declared.a < 1 ? compositeOver(declared, background) : declared
    return [
      {
        text: text.slice(0, 60),
        colour: formatColour(foreground),
        background: formatColour(background),
        ratio: contrastRatio(foreground, background),
        fontSizePx: Number(style.fontSize.replace('px', '')),
      },
    ]
  }

  return Array.from(document.querySelectorAll('*')).filter(rendersOwnText).flatMap(measure)
}

function violationOf(
  measurement: TextContrastMeasurement,
  rules: TextContrastRules,
): readonly TextContrastViolation[] {
  const contrastViolation: readonly TextContrastViolation[] =
    measurement.ratio < rules.minimumContrast
      ? [{ ...measurement, reason: 'below-minimum-contrast' }]
      : []
  const sizeViolation: readonly TextContrastViolation[] =
    measurement.fontSizePx < rules.minimumFontSizePx
      ? [{ ...measurement, reason: 'below-minimum-size' }]
      : []
  return [...contrastViolation, ...sizeViolation]
}

async function findTextContrastMeasurements(
  page: Page,
): Promise<readonly TextContrastMeasurement[]> {
  return page.evaluate(readTextContrast)
}

export async function findTextContrastViolations(
  page: Page,
  rules: TextContrastRules = LIVING_CAD_TEXT_CONTRAST_RULES,
): Promise<readonly TextContrastViolation[]> {
  const measurements = await findTextContrastMeasurements(page)
  return measurements.flatMap((measurement) => violationOf(measurement, rules))
}

export function formatTextContrastViolation(
  route: string,
  violation: TextContrastViolation,
): string {
  return [
    route,
    violation.reason,
    `${violation.ratio.toFixed(2)}:1`,
    `${String(violation.fontSizePx)}px`,
    `${violation.colour} on ${violation.background}`,
    `"${violation.text}"`,
  ].join(' | ')
}
