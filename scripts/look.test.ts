import { expect, test } from 'bun:test'
import { address, fileName, knownLooks, parse, plan, report, standIns, stayed, themesOf, widthsOf, within, type Seen } from './look'

const seen = (more: Partial<Seen> = {}): Seen => ({ path: 'ui/Button', width: 1280, theme: 'light', look: 'neutral', file: 'ui-Button.png', errors: [], fonts: [], standIns: [], notes: [], ...more })

test('plan makes every combination, fileName one safe name each', () => {
  const shots = plan(['/ui/Button', 'app/ledger/'], [1280, 390], ['light', 'dark'], ['neutral'])
  expect(shots).toHaveLength(8)
  const names = shots.map(shot => fileName(shot))
  expect(new Set(names).size).toBe(8)
  expect(names[0]).toBe('ui-Button.neutral.light.1280.png')
  expect(names.every(name => /^[\w.-]+$/.test(name))).toBe(true)
  expect(fileName({ path: '', width: 390, theme: 'dark', look: 'soft' })).toBe('home.soft.dark.390.png')
  expect(fileName(shots[0]!, { density: 'compact', locale: 'de' })).toBe('ui-Button.neutral.light.compact.de.1280.png')
  expect(fileName(shots[0]!, { press: '[data-action="send"]', locale: 'en' })).toBe('ui-Button.neutral.light.press-data-action-send.1280.png')
})

test('an address that names its look is taken once, in that look', () => {
  const shots = plan(['app/ledger/orders', 'app/starter/', 'ui/Button'], [1280], ['light'], ['neutral', 'soft'], ['ledger', 'neutral', 'soft'])
  expect(shots.map(({ path, look }) => `${path} ${look}`)).toEqual(['app/ledger/orders ledger', 'app/starter/ neutral', 'app/starter/ soft', 'ui/Button neutral', 'ui/Button soft'])
})

test('an address that names its look or its theme is taken in that one only, one that follows the system in all', () => {
  const taken = (path: string): string[] => plan([path], [1280], ['light', 'dark'], ['neutral', 'soft'], ['ledger', 'neutral', 'soft']).map(({ look, theme }) => `${look} ${theme}`)
  expect(taken('ui/Button?theme=dark&look=ledger')).toEqual(['ledger dark'])
  expect(taken('ui/Button?theme=dark')).toEqual(['neutral dark', 'soft dark'])
  expect(taken('ui/Button?theme=auto')).toEqual(['neutral light', 'neutral dark', 'soft light', 'soft dark'])
  // The page would fall back to its own, and the file would say another.
  expect(() => taken('app/agents/?bare=1&look=gone')).toThrow('app/agents/?bare=1&look=gone: no look named gone; there are ledger, neutral, soft')
  expect(() => taken('ui/Button?theme=drak')).toThrow('no theme named drak')
  expect(() => taken('ui/Button?density=tight')).toThrow('no density named tight')
})

test('a page that went on elsewhere is not the one that was asked for', () => {
  expect(stayed('http://x/app/starter/customers/?look=soft', 'http://x/app/starter/customers')).toBe(true)
  expect(stayed('http://x/app/starter/', 'http://x/app/starter/customers/cus-002?look=soft')).toBe(false)
  // The door of an application leads to its first view, one of its rooms nowhere else.
  expect([stayed('http://x/app/chat/catch-up?bare=1', 'http://x/app/chat/'), stayed('http://x/app/chat/orders/new', 'http://x/app/chat/orders')]).toEqual([true, false])
})

test('what never comes is given up on', async () => {
  const failed = (work: Promise<unknown>): Promise<string> => within(20, work, 'too late').then(String, ({ message }: Error) => message)
  expect(await Promise.all([failed(new Promise(() => {})), failed(Promise.resolve('there')), failed(Promise.reject(new Error('broken')))])).toEqual(['too late', 'there', 'broken'])
})

test('the address carries what differs from the usual and keeps what the path says', () => {
  const shot = { path: 'app/starter/orders?page=2&theme=light', width: 1280, theme: 'dark', look: 'ledger' }
  expect(address('http://x', shot, 'comfortable')).toBe('http://x/app/starter/orders?page=2&theme=light&bare=1&look=ledger&density=comfortable')
  expect(address('http://x', { ...shot, path: 'app/projects/', look: 'neutral', theme: 'light' }, 'comfortable')).toBe('http://x/app/projects/?bare=1&look=neutral&theme=light&density=comfortable')
  // Not said, it stays the application's own: some are compact.
  expect(address('http://x', { ...shot, path: 'app/projects/', look: 'neutral', theme: 'light' }, '')).toBe('http://x/app/projects/?bare=1&look=neutral&theme=light')
  // The site's bar puts the application into a frame, which nobody looks into.
  expect(address('http://x', { ...shot, path: 'app/projects/', look: 'neutral', theme: 'light' }, '', true)).toBe('http://x/app/projects/?look=neutral&theme=light')
  expect(address('http://x', { ...shot, path: 'ui/Button', look: 'neutral', theme: 'light' }, 'compact')).toBe('http://x/ui/Button?bare=1&density=compact')
  expect(address('http://x', { ...shot, path: 'ui/Button', look: 'neutral', theme: 'light' }, 'comfortable', true)).toBe('http://x/ui/Button')
})

test('a wrong flag, a flag without its value and no page are errors', () => {
  expect(parse(['ui/Button', '--full', '--widths=390']).options).toMatchObject({ full: 'yes', widths: '390', themes: 'light' })
  expect(() => parse(['ui/Button', '--width=390'])).toThrow('unknown flag --width')
  expect(() => parse(['ui/Button', '--only'])).toThrow('--only needs a value')
  expect(() => parse([])).toThrow('which page?')
  expect(knownLooks()).toContain('neutral')
})

test('a theme or a width that is none is an error, not a picture under a wrong name', () => {
  expect([widthsOf('1280, 390'), themesOf('light,dark')]).toEqual([[1280, 390], ['light', 'dark']])
  expect(() => themesOf('light,drak')).toThrow('no theme named drak')
  expect(() => widthsOf('1280,wide')).toThrow('no width: wide')
})

test('the line says what was found, what was not looked into, and never "ok"', () => {
  expect(report(seen())).toBe('ui-Button.png  nothing found')
  expect(report(seen({ frames: 8, notes: ['(the screen only: a modal is open)'] }))).toBe('ui-Button.png  nothing found  8 frames not looked into  (the screen only: a modal is open)')
  expect(report(seen({ failed: 'no such page: nothing to see in main' }))).toBe('ui-Button.png  FAILED no such page: nothing to see in main')
  const line = report(seen({ errors: ['x is undefined', 'x is undefined'], cut: [{ by: 'main.main', side: 'right', px: 281, count: 2, what: ['"Soft"'] }, { by: 'the screen', side: 'bottom', px: 60, count: 1, what: ['"Save"'] }], small: ['"net"'] }))
  expect(line).toBe('ui-Button.png  2 errors: x is undefined; 2 cut by main.main, right, up to 281 px: "Soft"; 1 outside the screen, bottom, up to 60 px: "Save"; under 12 px: "net"')
  expect(standIns([seen({ standIns: ['Liberation Serif for Iowan Old Style (h1)'], look: 'ledger' }), seen({ standIns: ['Liberation Serif for Iowan Old Style (h1)'], look: 'ledger' }), seen()])).toEqual(['ledger: do not judge its type here, the browser draws Liberation Serif for Iowan Old Style (h1)'])
})
