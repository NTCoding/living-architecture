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
  const parseChannels = (value: string): ColourChannels => {
    const parts = value.match(/[\d.]+/g) ?? []
    const channelAt = (index: number): number => Number(parts[index] ?? '0')
    return {
      r: channelAt(0),
      g: channelAt(1),
      b: channelAt(2),
      a: parts.length > 3 ? channelAt(3) : 1,
    }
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
    const own = parseChannels(getComputedStyle(node).backgroundColor)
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
    const declared = parseChannels(style.color)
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

export async function findTextContrastMeasurements(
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
