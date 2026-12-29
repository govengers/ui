// The looks: a preset with the login pattern and the page recipes that suit it (patterns/choosing-a-look.md
// says the same in prose; looks.test.ts keeps the two and ui/presets/ in step).
import { lookPrompt } from './site/files/prompts'

export interface Look {
  preset: string
  /** AppShell's layout. */
  shell: 'bar' | 'sidebar' | 'top' | 'tiles'
  /** What it is for, one sentence. */
  suits: string
  /** What its BrandPanel shows (`--ui-brand-pattern` in the preset); none: the sign-in stands alone. */
  pattern: 'herringbone' | 'signals' | 'account book' | 'loading bays' | 'depth lines' | 'planting plan' | 'round tiles' | 'none'
  dashboard: 'Dashboard' | 'FigureDashboard' | 'MosaicDashboard' | 'WatchDashboard'
  /** How the start page is arranged, its prop of that name: WatchDashboard in panes, FigureDashboard as an account, MosaicDashboard with one job at a time. */
  arrange?: 'panes' | 'account' | 'next'
  list: 'ListPage' | 'Directory'
  /** Its start page shows the work of the day as pictures, and a customer the place (`pictures` of MosaicDashboard and DetailPage). */
  pictures?: true
  /** The look whose faces it shows (ui/fonts/<name>.css), for a look derived from a brand. */
  fonts?: string
}

export const looks: readonly Look[] = [
  { preset: 'neutral', suits: 'Internal tools people read and fill in all day, where nothing else should draw attention.', shell: 'sidebar', pattern: 'none', dashboard: 'Dashboard', list: 'ListPage' },
  { preset: 'soft', suits: 'Products a small team opens a few times a day: few things at once, said in whole sentences.', shell: 'sidebar', pattern: 'round tiles', dashboard: 'MosaicDashboard', list: 'ListPage' },
  { preset: 'paper', suits: 'Hospitality, services and documents: warm, calm, one sheet to read at a time.', shell: 'top', pattern: 'herringbone', dashboard: 'FigureDashboard', list: 'ListPage' },
  { preset: 'slate', suits: 'Technical products and consoles, where many rows and several panes are in view at once.', shell: 'bar', pattern: 'signals', dashboard: 'WatchDashboard', arrange: 'panes', list: 'ListPage' },
  { preset: 'ledger', suits: 'Finance, law and administration: columns that add up, ruled like an account book.', shell: 'top', pattern: 'account book', dashboard: 'FigureDashboard', arrange: 'account', list: 'ListPage' },
  { preset: 'signal', suits: 'Workshops, warehouses and events: read from a step away, pressed with gloves on.', shell: 'tiles', pattern: 'loading bays', dashboard: 'MosaicDashboard', arrange: 'next', list: 'ListPage' },
  { preset: 'harbour', suits: 'Operations, dispatch and monitoring: open all day, what waits for somebody comes first.', shell: 'sidebar', pattern: 'depth lines', dashboard: 'WatchDashboard', list: 'ListPage' },
  { preset: 'orchard', suits: 'Clubs, communities and shops, where people look for a face or a place.', shell: 'top', pattern: 'planting plan', dashboard: 'MosaicDashboard', pictures: true, list: 'Directory' },
]

/** The start page of a look as Markdown, with the prop the look needs: WatchDashboard with `arrange="panes"`. */
export const startPage = ({ dashboard, arrange, pictures }: Look, name: string = dashboard): string => `${name}${arrange ? ` with \`arrange="${arrange}"\`` : ''}${pictures ? ' with `pictures`' : ''}`

/** What a human pastes to a coding agent in the target project. */
export function instruction(look: Look, derived = false): string {
  if (derived) return `Set up the UI from govengers/ui (ui-start, full mode) for the brand "${look.preset}": take brands/${look.preset}/DESIGN.md as the project's DESIGN.md and brands/${look.preset}/preset.css as src/ui/presets/${look.preset}.css${look.fonts ? `, ui/fonts/${look.fonts}.css with the files it names` : ''}, then work through the implementation plan in DESIGN.md step by step.`
  return lookPrompt(look.preset)
}
