// The queue alone: how long a toast stays, what takes the place of what, and which three are seen.
import { afterEach, describe, expect, test } from 'bun:test'
import { dismiss, onScreen, toast, toastItem, toasts, type ToastOptions } from './toast'

afterEach(() => void toasts.splice(0))
const messages = () => toasts.map(({ message }) => message)
const seen = () => onScreen(toasts).map(({ message }) => message)
const undo = { label: 'Undo', run: () => undefined }

describe('how long it stays', () => {
  const stay = (options: ToastOptions) => toastItem(options, 1).remaining
  test('five seconds, and longer when there is more to read', () => {
    expect(stay({ message: 'Saved' })).toBe(5000)
    expect(stay({ message: 'x'.repeat(60), detail: 'x'.repeat(60) })).toBe(8400)
  })
  test('until it is closed, when somebody has to act on it, or it is not over', () => {
    for (const options of [{ variant: 'danger' }, { variant: 'warning' }, { busy: true }, { action: undo }] as const) {
      expect(stay({ message: 'x', ...options })).toBe(Infinity)
    }
  })
  test('as long as the caller says', () => {
    expect(stay({ message: 'x', action: undo, duration: 10_000 })).toBe(10_000)
    expect(stay({ message: 'x', duration: Infinity })).toBe(Infinity)
  })
})

describe('one thing, one toast', () => {
  test('the end of a job takes the place of its beginning', () => {
    const first = toast({ key: 'export', message: 'Exporting', busy: true })
    toast({ message: 'Saved' })
    const last = toast({ key: 'export', message: 'The export is ready', variant: 'success' })
    expect(last).toBe(first)
    expect(messages()).toEqual(['The export is ready', 'Saved'])
    expect([toasts[0]!.busy, toasts[0]!.remaining, toasts[0]!.again, toasts[0]!.times]).toEqual([false, 5000, true, 1])
  })
  test('the same refusal again is counted, with its full time', () => {
    toast({ message: 'Not sent', variant: 'danger' })
    toast({ message: 'Saved' })
    toasts[1]!.remaining = 1
    toast({ message: 'Not sent', variant: 'danger' })
    toast({ message: 'Saved' })
    expect(toasts.map(({ message, times, remaining }) => [message, times, remaining])).toEqual([['Not sent', 2, Infinity], ['Saved', 2, 5000]])
  })
  test('two with an action are two: each takes back something else', () => {
    toast({ message: 'Archived', action: undo })
    toast({ message: 'Archived', action: undo })
    expect(toasts.length).toBe(2)
  })
  test('closed, it can come again', () => {
    dismiss(toast({ key: 'export', message: 'Exporting', busy: true }))
    toast({ key: 'export', message: 'The export is ready' })
    expect(messages()).toEqual(['The export is ready'])
  })
})

describe('which three are seen', () => {
  test('the newest, though three that stay came before it', () => {
    for (const id of ['A', 'B', 'C']) toast({ message: `${id} archived`, action: undo })
    toast({ message: 'Invoice sent' })
    expect(seen()).toEqual(['B archived', 'C archived', 'Invoice sent'])
  })
  test('an error before what is only news', () => {
    toast({ message: 'Not sent', variant: 'danger' })
    for (const id of ['A', 'B', 'C']) toast({ message: `${id} archived`, action: undo })
    expect(seen()).toEqual(['Not sent', 'B archived', 'C archived'])
    toast({ message: 'Second', variant: 'danger' })
    toast({ message: 'Third', variant: 'danger' })
    toast({ message: 'Saved' })
    expect(seen()).toEqual(['Second', 'Third', 'Saved'])
  })
  test('one that has news in its old place', () => {
    toast({ key: 'export', message: 'Exporting', busy: true })
    for (const id of ['A', 'B', 'C']) toast({ message: `${id} archived`, action: undo })
    expect(seen()).toEqual(['A archived', 'B archived', 'C archived'])
    toast({ key: 'export', message: 'The export is ready' })
    expect(seen()).toEqual(['The export is ready', 'B archived', 'C archived'])
  })
})
