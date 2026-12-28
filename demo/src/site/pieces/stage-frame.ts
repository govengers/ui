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

export type ToStage = { to: 'stage'; state: Partial<StageState> }
export type FromStage = { from: 'stage'; ready?: true; height?: number; failed?: string }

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
  let props: Record<string, unknown> = {}
  try { props = JSON.parse(query.get('props') ?? '{}') as Record<string, unknown> } catch { /* a cut address: the example as it is */ }
  return {
    piece, look, props, run: 0, open: query.has('open'),
    example: Math.max(0, Math.trunc(Number(query.get('example')) || 0)),
    theme: one(['auto', 'light', 'dark'], query.get('theme')),
    density: one(['comfortable', 'compact'], query.get('density')),
    dir: one(['ltr', 'rtl'], query.get('dir')),
    lang: one(['en', 'de'], query.get('lang')),
    motion: one(['system', 'full', 'slow', 'reduced'], query.get('motion')),
  }
}
