// What a report carries, in words: nobody can agree to JSON. "Chrome 156, Linux" in place of a
// user agent, "GET /api/v1/orders, no answer" in place of an object.
import type { FeedbackEntry, FeedbackEnvironment } from './feedback'

/** "Chrome 156, Windows"; the user agent itself where it is none of the usual ones. */
export function browserOf(userAgent: string): string {
  const browser = ([['Edge', /Edg\w*\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+)[\d.]* .*Safari/]] as const)
    .flatMap(([name, pattern]) => { const found = pattern.exec(userAgent); return found ? [`${name} ${found[1]}`] : [] })[0]
  const system = ([['iPhone', /iPhone/], ['iPad', /iPad/], ['Android', /Android/], ['Windows', /Windows/], ['macOS', /Mac OS X/], ['ChromeOS', /CrOS/], ['Linux', /Linux/]] as const).find(([, pattern]) => pattern.test(userAgent))?.[0]
  return browser ? [browser, system].filter(Boolean).join(', ') : userAgent.slice(0, 60)
}

/** The page without its address: "/customers/cus-12?…"; the dots stand for options whose values were masked. */
export function pathOf(url: string): string {
  let path = url
  try {
    const { pathname, search } = new URL(url)
    path = pathname + search
  } catch { /* written without an address, it is one already */ }
  const masked = /\[redacted\]|%5Bredacted%5D/i
  const [place = '', ...rest] = path.split(/(?=[?#])/)
  return place.replace(new RegExp(masked, 'gi'), '…') + rest.map((part) => (masked.test(part) ? `${part[0]}…` : part)).join('')
}

export const deviceOf = ({ userAgent, viewport, version }: FeedbackEnvironment): string => [browserOf(userAgent), viewport.replace('x', ' x '), version].filter(Boolean).join(', ')

/** One line for one entry, and what is behind it when that is more. `none`: how a request without an answer is said. */
export function lineOf(entry: FeedbackEntry, none: string): { line: string; more: string | undefined; failed: boolean } {
  if (entry.kind === 'request') {
    const line = `${entry.method} ${pathOf(entry.url)}, ${entry.status ?? none}`
    return { line, more: [entry.url, entry.error, `${entry.ms} ms`].filter(Boolean).join('\n'), failed: true }
  }
  const [first = '', ...rest] = entry.text.split('\n')
  return { line: first.slice(0, 200), more: rest.length > 0 || first.length > 60 ? entry.text : undefined, failed: entry.level === 'error' || entry.level === 'uncaught' }
}

export interface Cover { x: number; y: number; width: number; height: number }

/** The picture with black over these places, for good: what is covered is not in what is sent. */
export async function cover(source: string, places: readonly Cover[]): Promise<string> {
  if (places.length === 0) return source
  const image = new Image()
  image.src = source
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const context = canvas.getContext('2d')
  if (!context) throw new Error('no canvas')
  context.drawImage(image, 0, 0)
  context.fillStyle = 'black'
  for (const { x, y, width, height } of places) context.fillRect(x * canvas.width, y * canvas.height, width * canvas.width, height * canvas.height)
  return canvas.toDataURL('image/jpeg', 0.8)
}
