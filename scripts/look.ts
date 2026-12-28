// Look at pages the way a user sees them, from the command line: one picture per page, width, theme
// and look, and one line each with what a picture hides (script errors, a page wider than the
// screen, text cut without a title). For reviews by people and agents; CI does not run it.
//
//   bun scripts/look.ts ui/Button pages/Dashboard --widths=1280,390 --themes=light,dark --looks=neutral,ledger
//
// Paths are demo routes. `--base=<url>` uses a running server, else one is started. `--out=<dir>` is
// where the pictures go. `--full` takes the whole page, `--only=<css>` one element, `--do=<js>` runs
// in the page first (press a button, open a dialog), `--motion` keeps animations, `--json` prints JSON.
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Browser } from '@playwright/test'
import { launchBrowser, withDemoServer } from './screenshots'

export interface Shot { path: string; width: number; theme: string; look: string }
export interface Seen extends Shot { file: string; errors: string[]; overflow: number; cut: string[]; failed?: string }

const flag = (name: string, fallback: string): string => process.argv.find(argument => argument.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback
const has = (name: string): boolean => process.argv.includes(`--${name}`)

/** Every combination, in the order the flags name them. */
export function plan(paths: readonly string[], widths: readonly number[], themes: readonly string[], looks: readonly string[]): Shot[] {
  return paths.flatMap(path => looks.flatMap(look => themes.flatMap(theme => widths.map(width => ({ path: path.replace(/^\/+/, ''), width, theme, look })))))
}

export function fileName({ path, width, theme, look }: Shot): string {
  return `${(path || 'home').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '')}.${look}.${theme}.${width}.png`
}

async function take(browser: Browser, base: string, shot: Shot, out: string): Promise<Seen> {
  const touch = shot.width < 640
  const context = await browser.newContext({ viewport: { width: shot.width, height: touch ? 844 : 900 }, hasTouch: touch, isMobile: touch, colorScheme: shot.theme === 'dark' ? 'dark' : 'light', reducedMotion: has('motion') ? 'no-preference' : 'reduce' })
  await context.addInitScript(([look, theme]) => {
    localStorage.setItem('demo.preset', look!)
    localStorage.setItem('demo.theme', theme!)
  }, [shot.look, shot.theme])
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const seen: Seen = { ...shot, file: join(out, fileName(shot)), errors: [], overflow: 0, cut: [] }
  page.on('pageerror', error => seen.errors.push(error.message.slice(0, 200)))
  page.on('console', message => { if (message.type() === 'error') seen.errors.push(message.text().slice(0, 200)) })
  try {
    await page.goto(`${base}/${shot.path}`, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.waitForTimeout(Number(flag('wait', '700')))
    const script = flag('do', '')
    if (script) {
      await page.evaluate(script)
      await page.waitForTimeout(500)
    }
    seen.overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    seen.cut = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('body *')]
      .filter(element => element.scrollWidth > element.clientWidth + 1 && getComputedStyle(element).textOverflow === 'ellipsis' && element.clientWidth > 0 && !element.closest('[title]'))
      .map(element => element.textContent!.trim().slice(0, 50)).slice(0, 8))
    const only = flag('only', '')
    if (only) await page.locator(only).first().screenshot({ path: seen.file })
    else await page.screenshot({ path: seen.file, fullPage: has('full') })
  } catch (error) {
    seen.failed = String(error).split('\n')[0]!.slice(0, 200)
  }
  await context.close().catch(() => {})
  return seen
}

async function run(base: string): Promise<boolean> {
  const paths = process.argv.slice(2).filter(argument => !argument.startsWith('--'))
  const list = (name: string, fallback: string): string[] => flag(name, fallback).split(',').filter(Boolean)
  const queue = plan(paths, list('widths', '1280').map(Number), list('themes', 'light'), list('looks', 'neutral'))
  const out = resolve(flag('out', join(import.meta.dir, '..', 'test-results', 'look')))
  mkdirSync(out, { recursive: true })
  const browser = await launchBrowser()
  const all: Seen[] = []
  await Promise.all(Array.from({ length: Number(flag('parallel', '4')) }, async () => {
    for (let shot = queue.shift(); shot; shot = queue.shift()) all.push(await take(browser, base, shot, out))
  }))
  await browser.close()
  all.sort((a, b) => a.file.localeCompare(b.file))
  if (has('json')) console.log(JSON.stringify(all, null, 1))
  else for (const { file, errors, overflow, cut, failed } of all) console.log([file, failed ? `FAILED ${failed}` : 'ok', overflow > 0 ? `${overflow} px wider than the screen` : '', errors.length ? `${errors.length} errors: ${[...new Set(errors)].slice(0, 2).join(' | ')}` : '', cut.length ? `cut: ${cut.join(' | ')}` : ''].filter(Boolean).join('  '))
  return all.every(({ failed }) => !failed)
}

if (import.meta.main) {
  const base = flag('base', '')
  const ok = base ? await run(base.replace(/\/$/, '')) : await withDemoServer(run)
  process.exit(ok ? 0 : 1)
}
