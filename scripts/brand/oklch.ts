// Colour arithmetic for the brand scripts: hex to OKLCH and back, in the sRGB gamut. OKLCH, because
// equal steps of its lightness look equal in every hue, so a brand's hue can take over the
// lightness structure of a look.

export type Rgb = [number, number, number]
export interface Oklch { l: number; c: number; h: number }

const toLinear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const toGamma = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)

export function parseHex(hex: string): Rgb {
  const match = /^#([0-9a-f]{6})$/i.exec(hex)
  if (!match) throw new Error(`"${hex}" is not a #rrggbb colour`)
  const n = parseInt(match[1]!, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function toHex(rgb: readonly number[]): string {
  return `#${rgb.map(v => Math.round(Math.min(Math.max(v, 0), 255)).toString(16).padStart(2, '0')).join('')}`
}

export const hexToOklch = (hex: string): Oklch => rgbToOklch(parseHex(hex))

/** Of channels from 0 to 255, whole or not: a colour that was mixed keeps its hue also where it is nearly black. */
export function rgbToOklch(rgb: Rgb): Oklch {
  const [r, g, b] = rgb.map(v => toLinear(v / 255)) as Rgb
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(a, bb), h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 }
}

function toLinearRgb({ l, c, h }: Oklch): Rgb {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const [x, y, z] = [(l + 0.3963377774 * a + 0.2158037573 * b) ** 3, (l - 0.1055613458 * a - 0.0638541728 * b) ** 3, (l - 0.0894841775 * a - 1.291485548 * b) ** 3]
  return [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z]
}

/** The nearest hex: lightness and hue stay, chroma gives way until the colour is inside sRGB. */
export function oklchToHex(colour: Oklch): string {
  const l = Math.min(Math.max(colour.l, 0), 1)
  const inside = (c: number): boolean => toLinearRgb({ l, c, h: colour.h }).every(v => v >= -0.0005 && v <= 1.0005)
  let c = Math.max(colour.c, 0)
  if (!inside(c)) {
    let low = 0
    for (let step = 0; step < 24; step += 1) {
      const middle = (low + c) / 2
      if (inside(middle)) low = middle
      else c = middle
    }
    c = low
  }
  return toHex(toLinearRgb({ l, c, h: colour.h }).map(v => toGamma(Math.max(v, 0)) * 255))
}

/** What a browser paints for it: a channel outside sRGB is cut off, lightness and hue give. */
export function paintedRgb(colour: Oklch): Rgb {
  return toLinearRgb(colour).map(v => Math.min(Math.max(toGamma(Math.max(v, 0)), 0), 1) * 255) as Rgb
}

/** The distance of two hues in degrees, 0 to 180. */
export function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

/** The perceived distance of two colours (OKLab): 0.02 is just visible, 0.1 clearly another colour. */
export function distance(a: string, b: string): number {
  const [x, y] = [hexToOklch(a), hexToOklch(b)]
  const flat = ({ c, h }: Oklch): [number, number] => [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)]
  const [p, q] = [flat(x), flat(y)]
  return Math.hypot(x.l - y.l, p[0] - q[0], p[1] - q[1])
}
