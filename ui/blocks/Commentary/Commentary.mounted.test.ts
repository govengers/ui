import { afterEach, describe, expect, test } from 'bun:test'
import { key, mount, settle, until } from '../../../scripts/test/mount'
import { usePopovers } from '../../../scripts/test/popover'
import Commentary from './Commentary.vue'
import { pretend } from './pretend'
import type { Recorder, Tools } from './recorder'

usePopovers()

let recorder: Recorder
afterEach(async () => { await recorder.finish() })

const fresh = (tools: Partial<Tools> = {}): ReturnType<typeof mount> => { recorder = pretend(tools); return mount(Commentary, () => ({ app: 'Strazze', recorder })) }
const button = (name: string): HTMLButtonElement | undefined => [...document.querySelectorAll('button')].find((each) => (each.getAttribute('aria-label') ?? each.textContent)?.trim() === name)
const chord = (letter: string): KeyboardEvent => key(document.body, letter, { ctrlKey: true, shiftKey: true, code: `Key${letter.toUpperCase()}` })

describe('Commentary', () => {
  test('asks first, records, and says where it lies', async () => {
    fresh()
    await settle()
    button('Speak your feedback')!.click()
    await settle()
    expect(document.body.textContent).toContain('Use the page and say what you think')
    button('Start recording')!.click()
    await until(() => recorder.state.phase === 'recording')
    await settle()
    // The panel has gone with the press that started it: the focus is on what ends it.
    expect(document.activeElement).toBe(button('Stop and hand over')!)
    button('Stop and hand over')!.click()
    await until(() => document.querySelector('.ui-commentary-done') !== null)
    expect(document.querySelector('.ui-commentary-done')!.textContent).toContain('.feedback/')
    expect(document.body.textContent).toContain('This button up here')
    button('Close')!.click()
    await settle()
    expect(recorder.state.phase).toBe('idle')
  })

  test('is started, marked and ended by keys, and the first press only opens the panel', async () => {
    fresh()
    await settle()
    expect(chord('k').defaultPrevented).toBe(true)
    await settle()
    expect(recorder.state.phase).toBe('idle')
    button('Start recording')!.click()
    await until(() => recorder.state.phase === 'recording')
    chord('m')
    expect(recorder.state.marks).toBe(1)
    chord('k')
    await until(() => recorder.state.phase === 'done')
  })

  test('is pulled out of the way by hand, and the letting go presses nothing', async () => {
    fresh()
    await settle()
    const edge = document.querySelector<HTMLElement>('.ui-commentary__edge')!
    const tab = button('Speak your feedback')!
    const at = (target: EventTarget, name: string, clientX: number, clientY: number): void => { target.dispatchEvent(new PointerEvent(name, { bubbles: true, cancelable: true, button: 0, clientX, clientY })) }
    at(tab, 'pointerdown', window.innerWidth - 5, window.innerHeight / 2)
    at(document.body, 'pointermove', 20, window.innerHeight * 0.3)
    at(document.body, 'pointerup', 20, window.innerHeight * 0.3)
    at(tab, 'click', 20, window.innerHeight * 0.3)
    await settle()
    expect(edge.dataset['side']).toBe('start')
    expect(tab.getAttribute('aria-expanded')).toBe('false')
    key(tab, 'ArrowRight')
    await settle()
    expect(edge.dataset['side']).toBe('end')
  })

  test('says why there is no voice', async () => {
    fresh({ hear: async () => { throw new DOMException('no', 'NotAllowedError') } })
    await settle()
    button('Speak your feedback')!.click()
    await settle()
    button('Start recording')!.click()
    await until(() => document.querySelector('[role=alert]') !== null)
    expect(document.querySelector('[role=alert]')!.textContent).toContain('no permission for the microphone')
  })

  test('hands the agent a sentence that says where, and that there are quick ones and larger ones', async () => {
    let copied = ''
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { copied = text } } })
    fresh({ deliver: async () => ({ to: 'desk', folder: '.feedback/a', why: 'no-key' }) })
    await settle()
    await recorder.start({ app: 'Strazze', language: 'en', pictures: false })
    await recorder.finish()
    await settle()
    button('Speak your feedback')!.click()
    await settle()
    button('Copy the prompt for your agent')!.click()
    await until(() => copied !== '')
    expect(copied).toContain('.feedback/a')
    expect(copied).toContain('bun run commentary')
    expect(copied).toContain('skill ui-feedback')
  })
})
