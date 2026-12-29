// What the page of a piece and the document in its stage say to each other. The stage is a frame, so
// the width, the look, the theme, the density and the direction are those of a real document: media
// queries, dialogs and `position: fixed` behave as in an application.

export interface StageState {
  /** The address of the piece: `ui/blocks/Board`. */
  piece: string
  example: number
  look: string
  theme: 'light' | 'dark' | 'auto'
  density: 'comfortable' | 'compact'
  dir: 'ltr' | 'rtl'
  /** The language of the words a piece brings along. */
  lang: 'en' | 'de'
  motion: 'full' | 'slow' | 'reduced' | 'system'
  props: Record<string, unknown>
  /** Counts up: the example starts again. */
  run: number
  /** What is behind a button comes out by itself. */
  open: boolean
}

/** What somebody turned on a stage; what is missing follows the site. */
export interface Turned {
  width: 'full' | '768' | '390'
  look?: string | undefined
  dark?: boolean | undefined
  compact?: boolean | undefined
  rtl: boolean
  slow: boolean
  german: boolean
}
export const untouched = (): Turned => ({ width: 'full', look: undefined, dark: undefined, compact: undefined, rtl: false, slow: false, german: false })

/** All of it in one word of the page's address: `390,ledger,dark`. Empty when nothing was turned. */
export const sayTurned = ({ width, look, dark, compact, rtl, slow, german }: Turned): string => [
  width === 'full' ? '' : width, look ?? '', dark === undefined ? '' : dark ? 'dark' : 'light', compact === undefined ? '' : compact ? 'compact' : 'comfortable',
  rtl ? 'rtl' : '', slow ? 'slow' : '', german ? 'german' : '',
].filter(Boolean).join()

/** The other way round. A word nobody knows says nothing. */
export function hearTurned(text: string, looks: readonly string[]): Turned {
  const words = new Set(text.split(','))
  const one = (yes: string, no: string): boolean | undefined => (words.has(yes) ? true : words.has(no) ? false : undefined)
  return {
    width: words.has('390') ? '390' : words.has('768') ? '768' : 'full', look: looks.find(look => words.has(look)),
    dark: one('dark', 'light'), compact: one('compact', 'comfortable'), rtl: words.has('rtl'), slow: words.has('slow'), german: words.has('german'),
  }
}

/** Two props that begin like a listener and are none. */
const words = ['oneStop', 'only']
/** Props out of an address, for a component: values only, and nothing that would become markup or a listener. */
export function propsIn(text: string | null | undefined): Record<string, unknown> {
  try {
    const read: unknown = JSON.parse(text || '{}')
    return Object.fromEntries(Object.entries(read as object).filter(([name, value]) => ['string', 'number', 'boolean'].includes(typeof value) && (words.includes(name) || !/^on|^(?:inner|outer)HTML$|^srcdoc$|^[.^]/i.test(name))))
  } catch { return {} }
}

/** No frame is higher than this, in px: more is nowhere on one screen. */
export const tallest = 820

/** A sheet from the bottom takes nine tenths of the screen at most, and here the frame is the screen: how high that has to be for one that
    needs so many px, and where the sheet begins in it. */
export function roomOfSheet(needs: number, frame: number): { from: number; to: number } {
  const to = Math.min(tallest, Math.max(frame, Math.ceil(needs / 0.9)))
  return { from: Math.floor(to - Math.min(needs, to * 0.9)), to }
}

export type ToStage = { to: 'stage'; state: Partial<StageState> }
export type FromStage = { from: 'stage'; ready?: true; height?: number; /** An open panel with what it belongs to: where both begin and end, from the top of the frame. */ room?: { from: number; to: number }; failed?: string; /** Where a link of the example leads, null once it stands at its beginning again. */ led?: string | null }

/** The address of the stage alone. `?bare=1` is the site without its frame, as for a sample application. */
export function stageAddress(base: string, state: Pick<StageState, 'piece' | 'example'> & Partial<StageState>): string {
  const query = new URLSearchParams({ bare: '1', example: String(state.example) })
  if (state.look) query.set('look', state.look)
  if (state.theme && state.theme !== 'auto') query.set('theme', state.theme)
  if (state.density === 'compact') query.set('density', 'compact')
  if (state.dir === 'rtl') query.set('dir', 'rtl')
  if (state.lang === 'de') query.set('lang', 'de')
  if (state.motion && state.motion !== 'system') query.set('motion', state.motion)
  if (state.open) query.set('open', '1')
  if (state.props && Object.keys(state.props).length > 0) query.set('props', JSON.stringify(state.props))
  return `${base}${state.piece}?${query}`
}

const one = <Value extends string>(all: readonly Value[], value: string | null): Value => all.find(each => each === value) ?? all[0]!

/** The other way round, for the document that opens at such an address. */
export function stateOf(piece: string, search: string, look: string): StageState {
  const query = new URLSearchParams(search)
  return {
    piece, look, props: propsIn(query.get('props')), run: 0, open: query.has('open'),
    example: Math.max(0, Math.trunc(Number(query.get('example')) || 0)),
    theme: one(['auto', 'light', 'dark'], query.get('theme')),
    density: one(['comfortable', 'compact'], query.get('density')),
    dir: one(['ltr', 'rtl'], query.get('dir')),
    lang: one(['en', 'de'], query.get('lang')),
    motion: one(['system', 'full', 'slow', 'reduced'], query.get('motion')),
  }
}
