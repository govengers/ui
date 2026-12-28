// The looks: a preset with the login pattern and the page recipes that suit it (patterns/choosing-a-look.md
// says the same in prose; looks.test.ts keeps the two and ui/presets/ in step).
export interface Look {
  preset: string
  /** AppShell's layout. */
  shell: 'bar' | 'sidebar' | 'top' | 'tiles'
  /** What it is for, one sentence. */
  suits: string
  pattern: 'ruled' | 'stripes' | 'contours' | 'seeds' | 'none'
  dashboard: 'Dashboard' | 'FigureDashboard' | 'MosaicDashboard'
  list: 'ListPage' | 'Directory'
  /** The look whose faces it shows (ui/fonts/<name>.css), for a look derived from a brand. */
  fonts?: string
}

export const looks: readonly Look[] = [
  { preset: 'neutral', suits: 'Internal tools where nothing should draw attention to itself.', shell: 'bar', pattern: 'none', dashboard: 'Dashboard', list: 'ListPage' },
  { preset: 'soft', suits: 'Modern products with a black-and-white base and little colour.', shell: 'sidebar', pattern: 'none', dashboard: 'MosaicDashboard', list: 'ListPage' },
  { preset: 'paper', suits: 'Hospitality and services that want warmth without playfulness.', shell: 'bar', pattern: 'ruled', dashboard: 'Dashboard', list: 'ListPage' },
  { preset: 'slate', suits: 'Technical products used mostly in dark mode.', shell: 'bar', pattern: 'contours', dashboard: 'Dashboard', list: 'ListPage' },
  { preset: 'ledger', suits: 'Finance, law and administration: figures first, everything ruled.', shell: 'top', pattern: 'ruled', dashboard: 'FigureDashboard', list: 'ListPage' },
  { preset: 'signal', suits: 'Workshops, logistics and events, read at arm\'s length.', shell: 'tiles', pattern: 'stripes', dashboard: 'MosaicDashboard', list: 'ListPage' },
  { preset: 'harbour', suits: 'Operations and monitoring, open all day.', shell: 'sidebar', pattern: 'contours', dashboard: 'FigureDashboard', list: 'ListPage' },
  { preset: 'orchard', suits: 'Clubs, communities and consumer products used now and then.', shell: 'top', pattern: 'seeds', dashboard: 'MosaicDashboard', list: 'Directory' },
]

/** What a human pastes to a coding agent in the target project. */
export function instruction(look: Look, derived = false): string {
  if (derived) return `Set up the UI from govengers/ui (ui-start, full mode) for the brand "${look.preset}": take brands/${look.preset}/DESIGN.md as the project's DESIGN.md and brands/${look.preset}/preset.css as src/ui/presets/${look.preset}.css${look.fonts ? `, ui/fonts/${look.fonts}.css with the files it names` : ''}, then work through the implementation plan in DESIGN.md step by step.`
  const login = look.pattern === 'none' ? 'LoginPage without an aside' : `LoginPage with a BrandPanel in its aside slot, pattern "${look.pattern}"`
  return `Set up the UI from govengers/ui (ui-start, full mode) with the look "${look.preset}": preset ui/presets/${look.preset}.css, ui/fonts/${look.preset}.css with the files it names, AppShell layout="${look.shell}", ${login}, ${look.dashboard} as the start page, ${look.list} for the main list. Follow patterns/choosing-a-look.md and write the choice into DESIGN.md.`
}
