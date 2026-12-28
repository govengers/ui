// How a token's value reads for a person, and how it is drawn.
export type Kind = 'ground' | 'ink' | 'line' | 'space' | 'height' | 'radius' | 'shadow' | 'face' | 'size' | 'weight' | 'time' | 'curve' | 'icon' | 'plain'

/**
 * How a token is drawn. Its name says most of it; whether it is a colour at all says the browser
 * (`colour`): `--ui-chrome-scheme` is a word, `--ui-nav-edge` a length, `--ui-link` a colour.
 */
export function kindOf(name: string, colour?: boolean): Kind {
  const kind = byName(name)
  const painted = kind === 'ground' || kind === 'ink' || kind === 'line'
  if (colour === false && painted) return /corner/.test(name) ? 'radius' : 'plain'
  if (colour === true && !painted) return /link|-word/.test(name) ? 'ink' : /-(edge|border|rule)$/.test(name) ? 'line' : 'ground'
  return kind
}

/**
 * The token another one takes its value from here and now. A phone and a dense page have declarations of
 * their own (`--ui-page-p`), so of those it may name (`namedBy`) only one worth the same on this screen counts.
 */
export const takes = (name: string, named: readonly string[], worth: (name: string) => string | undefined): string | undefined => named.find((other) => worth(other) !== undefined && worth(other) === worth(name))

function byName(name: string): Kind {
  const own = name.slice('--ui-'.length)
  if (/^(ease)/.test(own)) return 'curve'
  if (/^duration|^stagger|^loading-delay/.test(own)) return 'time'
  if (/^font-/.test(own)) return 'face'
  if (/^text-(xs|sm|md|lg|xl|2xl|3xl)$|^table-text$|^field-text-min$/.test(own)) return 'size'
  if (/weight/.test(own)) return 'weight'
  if (/^icon-(sm|md|lg)$/.test(own)) return 'icon'
  if (/radius/.test(own)) return 'radius'
  if (/shadow/.test(own)) return 'shadow'
  if (/^(border|border-strong|divider|chart-grid|focus|nav-focus)$|-line$|^table-rule$/.test(own)) return 'line'
  if (/^on-|^(ink|ink-2|muted|placeholder|disabled-ink|nav-muted)$|-ink$/.test(own)) return 'ink'
  if (/^(space|travel|page-p|card-p|grid-gap|nav-inset|control-px|header-pad)/.test(own)) return 'space'
  if (/^(control-h|topbar-h|navrow-h|tabbar-h|touch-min|table-row-min|row-py)/.test(own)) return 'height'
  if (/^(bg|surface|sunk|raised|selected|chrome|scrim|track|skeleton|paper|text-selection|nav|accent|primary|danger|success|warning|info|chart|card-ground|table-(ground|stripe|head)$|header-ground)/.test(own) && !/case|tracking|count$/.test(own)) return 'ground'
  if (/^nav-count$/.test(own)) return 'ground'
  return 'plain'
}

/** The ground an ink is read on. */
export function groundFor(name: string): string {
  const own = name.slice('--ui-'.length)
  const named: Record<string, string> = { 'on-table-head-active': '--ui-table-head', 'nav-muted': '--ui-nav', 'on-tab': '--ui-tab-ground', 'on-tab-count': '--ui-tab-ground', 'on-current-count': '--ui-current', 'on-badge': '--ui-surface' }
  return named[own] ?? (own.startsWith('on-') ? `--ui-${own.slice(3)}` : '--ui-surface')
}

/** "rgb(28 98 64)" or "rgba(…)" as the computed style says it, to "#1c6240" or "#1c6240, 12 %". */
export function hex(value: string): string {
  const numbers = value.replace('color(srgb', '').match(/[\d.]+(?:e-\d+)?/g)?.map(Number)
  // A mix comes back as color(srgb 0.83 0.86 0.82), a plain colour as rgb(212 219 208).
  if (!numbers || !/^(rgb|color\(srgb)/.test(value)) return value
  const [r, g, b, alpha = 1] = value.startsWith('color') ? numbers.map((channel, index) => (index < 3 ? channel * 255 : channel)) : numbers
  if (alpha === 0) return 'none'
  return `#${[r!, g!, b!].map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}${alpha < 1 ? `, ${Math.round(alpha * 100)} %` : ''}`
}

/** The points of a curve for a drawing in a box of 1 by 1, time to the right and the way upwards. */
export function points(curve: string): [number, number][] {
  const bezier = /cubic-bezier\(([^)]+)\)/.exec(curve)
  if (bezier) {
    const [x1, y1, x2, y2] = bezier[1]!.split(',').map(Number) as [number, number, number, number]
    return Array.from({ length: 41 }, (_, index) => {
      const t = index / 40
      const at = (a: number, b: number): number => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3
      return [at(x1, x2), at(y1, y2)]
    })
  }
  const linear = /linear\((.+)\)/.exec(curve)
  if (!linear) return []
  const stops = linear[1]!.split(',').map((stop) => stop.trim().split(/\s+/))
  return stops.map(([way, time], index) => [time ? parseFloat(time) / 100 : index / (stops.length - 1), Number(way)])
}
