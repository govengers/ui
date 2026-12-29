// shortcuts: every key of the application in one place. One listener looks up what a key press means
// here and now: not while somebody types, not under an open dialog, and the part of the page that holds
// the focus first. The same list feeds the keys drawn beside a label (Kbd) and the overview behind "?"
// (ShortcutSheet), so that what is shown and what works cannot differ.
import { computed, getCurrentInstance, onActivated, onDeactivated, onScopeDispose, ref, shallowReactive, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue'
import { topModal } from './modal'

type Letter = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'i' | 'j' | 'k' | 'l' | 'm' | 'n' | 'o' | 'p' | 'q' | 'r' | 's' | 't' | 'u' | 'v' | 'w' | 'x' | 'y' | 'z'
type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
/** Signs by what comes out, however a keyboard makes them ("/" is Shift 7 in Germany). */
type Sign = '/' | '?' | '.' | ',' | '+' | '-' | '*' | '#' | '[' | ']' | '<' | '>'
type FKey = 'f1' | 'f2' | 'f3' | 'f4' | 'f5' | 'f6' | 'f7' | 'f8' | 'f9' | 'f10' | 'f11' | 'f12'
type Named = 'enter' | 'space' | 'escape' | 'tab' | 'backspace' | 'delete' | 'home' | 'end' | 'pageup' | 'pagedown' | 'arrowup' | 'arrowdown' | 'arrowleft' | 'arrowright' | FKey
/** `mod` is Cmd on a Mac and Ctrl everywhere else; `ctrl` is Ctrl on both. */
type Main = 'mod' | 'ctrl'
/** The browser keeps these for itself: tabs and windows. */
type Taken = `${Main}+${`${'' | 'shift+'}${'n' | 'q' | 't' | 'w'}`}`

/** With Ctrl or Cmd, or an F key: these never write a character. */
export type Chord = Exclude<`${Main}+${Letter | Digit | Sign | Named | `${'shift' | 'alt'}+${Letter | Named}`}`, Taken> | FKey
/** Keys of a shortcut: `'mod+z'`, `'?'`, `'shift+j'`, or two after each other: `'g t'`. */
export type Keys = Chord | Letter | Digit | Sign | Named | `${'shift' | 'alt'}+${Letter | Named}` | `${Letter} ${Letter}`

export type Shortcut = {
  /** What it does, as the overview shows it: "Approve". */
  label: string
  /** Without it the entry only stands in the overview: the piece that has the focus answers the key itself (Space lifts a card). */
  run?: ((event: KeyboardEvent) => void) | undefined
  /** While it is false this one does not answer: the key goes on to a wider part of the page that has a use for it (Escape unticks, then closes), else to the browser. The overview shows it all the same. */
  when?: boolean | undefined
  /** Runs again and again while the key is held: going down a list. */
  repeat?: boolean | undefined
} & (
  | { keys: Keys | readonly Keys[]; inFields?: false | undefined }
  /** Works while somebody types, too: "send". Only for keys that write nothing. */
  | { keys: Chord | 'escape' | readonly (Chord | 'escape')[]; inFields: true }
)

export interface ShortcutGroup { group: string; shortcuts: readonly Shortcut[] }

export interface ShortcutOptions {
  /** They work only while the focus is inside this element. */
  scope?: MaybeRefOrGetter<HTMLElement | null>
  /** They work under an open dialog, too: only for what is not about the page behind it. */
  overModals?: boolean
  /** `false`: the overview does not show them, for another entry with the same words does. */
  listed?: boolean
  /** Where they stand, when that is not the component's own element: an element in the dialog it opens. */
  within?: MaybeRefOrGetter<HTMLElement | null>
}

interface Entry {
  group: MaybeRefOrGetter<string>
  list: MaybeRefOrGetter<readonly Shortcut[]>
  scope: MaybeRefOrGetter<HTMLElement | null> | undefined
  overModals: boolean
  listed: boolean
  /** The component's element: tells whether it stands in the dialog that is open. Undefined: `within` is not on the page now, and nothing answers. */
  root: () => Node | null | undefined
}

const entries = shallowReactive<Entry[]>([])

/**
 * The keys of a component, for as long as it is on the page. `group` heads them in the overview. Where
 * two answer to the same key, the inner scope wins, then the one that came later.
 */
export function useShortcuts(group: MaybeRefOrGetter<string>, list: MaybeRefOrGetter<readonly Shortcut[]>, options: ShortcutOptions = {}): void {
  const component = getCurrentInstance()
  const entry: Entry = { group, list, scope: options.scope, overModals: options.overModals ?? false, listed: options.listed ?? true, root: () => (options.within === undefined ? (component?.proxy?.$el as Node | undefined) ?? null : toValue(options.within) ?? undefined) }
  const add = (): void => {
    if (entries.includes(entry)) return
    if (entries.length === 0) window.addEventListener('keydown', onKeydown)
    entries.push(entry)
  }
  const remove = (): void => {
    const at = entries.indexOf(entry)
    if (at < 0) return
    entries.splice(at, 1)
    // A page that is kept and comes back begins anew.
    if (begun?.by.includes(entry)) begin()
    if (entries.length === 0) window.removeEventListener('keydown', onKeydown)
  }
  add()
  onScopeDispose(remove)
  if (component) {
    onActivated(add)
    onDeactivated(remove)
  }
}

const closed = 'dialog:not([open]), dialog[data-closing], [inert]'
/** It stands in a dialog that is closed or on its way out, in a part that is inert (the pane a phone does not show), or its part of the page is not there. The keys that open a dialog are the dialog's own. */
function shut(entry: Entry): boolean {
  const root = entry.root()
  const scope = toValue(entry.scope)
  return root === undefined || root?.parentElement?.closest(closed) != null || (entry.scope !== undefined && (!scope || scope.closest(closed) !== null))
}

/** Everything that can be pressed on this page, in the order it was registered: the overview. */
export const shortcuts: ComputedRef<readonly ShortcutGroup[]> = computed(() => {
  void topModal.value // a dialog that opens or closes changes what can be pressed
  const groups = new Map<string, Shortcut[]>()
  for (const entry of entries) {
    if (!entry.listed || shut(entry)) continue
    const name = toValue(entry.group)
    groups.set(name, [...(groups.get(name) ?? []), ...toValue(entry.list)])
  }
  return [...groups].filter(([, list]) => list.length > 0).map(([group, list]) => ({ group, shortcuts: list }))
})

const stored = 'ui.single-keys'
const single = ref<boolean>()
/**
 * Whether letters, digits and signs act on their own, also with Shift (WCAG 2.1.4): speech input and a
 * heavy hand set them off by mistake. Kept in this browser. Keys with Ctrl, Cmd or Alt, arrows, Enter and F keys stay.
 */
export const singleKeys = computed<boolean>({
  get: () => (single.value ??= remembered()),
  set: (on) => {
    single.value = on
    try {
      if (on) localStorage.removeItem(stored)
      else localStorage.setItem(stored, 'off')
    } catch { /* A browser that keeps nothing: until the page is loaded again. */ }
  },
})
function remembered(): boolean {
  try { return localStorage.getItem(stored) !== 'off' } catch { return true }
}

// ---- What a key press means ----

export interface Pressed { modifiers: readonly string[]; key: string }

/** `'mod+shift+z'` in its parts; `'g t'` in its two presses. */
export function pressesOf(keys: Keys): Pressed[] {
  return keys.split(' ').map((press) => {
    const key = press.endsWith('+') ? '+' : press.slice(press.lastIndexOf('+') + 1)
    return { key, modifiers: press.slice(0, press.length - key.length).split('+').filter(Boolean) }
  })
}

const isSign = (key: string): boolean => key.length === 1 && !/[a-z0-9]/.test(key)

/** False for keys that write a character by themselves while the person has turned those off. */
export function worksNow(keys: Keys): boolean {
  return singleKeys.value || !pressesOf(keys).some(({ modifiers, key }) => key.length === 1 && !modifiers.some((modifier) => modifier !== 'shift'))
}

export const isApple = (): boolean => /mac|iphone|ipad|ipod/i.test((navigator as { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform)

/** The key that writes signs, which Windows reports as Ctrl and Alt. Firefox says the same of Option on a Mac: that one is Alt. */
const altGr = (event: KeyboardEvent): boolean => !isApple() && event.getModifierState('AltGraph')

/**
 * What was pressed, best guess first. What came out counts, so a letter is where the keyboard has it. On
 * a Greek or Russian layout, with Alt on a Mac and for the digits of a French one, where nothing we
 * know came out, the place of the key decides.
 */
function namesOf(event: KeyboardEvent): string[] {
  const key = event.key === ' ' ? 'space' : event.key.toLowerCase()
  // With AltGr somebody writes a sign: the euro on the E is no E.
  if (/^[a-z0-9]$/.test(key) || altGr(event)) return [key]
  const [, letter, digit] = /^(?:Key([A-Z])|Digit(\d))$/.exec(event.code) ?? []
  const place = letter !== undefined && (event.altKey || key === 'dead' || key.charCodeAt(0) > 127) ? letter.toLowerCase() : digit !== undefined && !event.shiftKey ? digit : undefined
  return place === undefined ? [key] : [key, place]
}

function matches({ modifiers, key }: Pressed, name: string, event: KeyboardEvent): boolean {
  if (key !== name) return false
  const wants = (modifier: string): boolean => modifiers.includes(modifier)
  const writes = altGr(event)
  const [ctrl, alt] = [event.ctrlKey && !writes, event.altKey && !writes]
  if (ctrl !== (wants('ctrl') || (wants('mod') && !isApple())) || event.metaKey !== (wants('mod') && isApple())) return false
  // Shift and Alt are how some layouts make a sign, and Shift how a French one makes a digit.
  if (alt !== wants('alt') && !(alt && isSign(key))) return false
  return event.shiftKey === wants('shift') || isSign(key) || /^\d$/.test(key)
}

const noText = ['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit']

/** The element takes this key for itself, before any shortcut. */
function takes(target: Element, name: string, { ctrlKey, metaKey, altKey }: KeyboardEvent): boolean {
  const plain = !ctrlKey && !metaKey && !altKey
  if (!plain) return false
  // Letters find an entry in a menu and in a list of choices.
  if (name.length === 1 && target.closest('[role="menu"], [role="menubar"], [role="listbox"]')) return true
  if (name === 'enter' || name === 'space') return target.closest('a[href], button, summary, input, [role="button"], [role="link"], [role="menuitem"], [role="option"], [role="tab"]') !== null
  return /^(arrow|home|end|page)/.test(name) && target.matches('input:not([type="checkbox"]), [role="slider"], [role="tab"], [role="menuitem"], [role="option"], [role="separator"]')
}

function isField(target: Element): boolean {
  if (target instanceof HTMLInputElement) return !noText.includes(target.type)
  return target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target.closest('[contenteditable]:not([contenteditable="false"])') !== null
}

interface Found { entry: Entry; shortcut: Shortcut; scope: Element | null; presses: Pressed[] }

/** The focus is in a panel that was opened over the page, and this belongs to a part of the page that is neither in it nor around it. */
const isBehind = (panel: Element | null, root: Node | null | undefined): boolean => panel !== null && root != null && !panel.contains(root) && !root.contains(panel)
/** A letter or a digit alone. */
const isPlain = ([one, second]: readonly Pressed[]): boolean => second === undefined && one!.modifiers.length === 0 && /^[a-z0-9]$/.test(one!.key)

/** All that could be meant here: turned on, in reach of the focus, not under a dialog, and for a letter alone not beside the open panel either. */
function* inReach(target: Element): Generator<Found> {
  const field = isField(target)
  const panel = target.closest('[popover="auto"], [popover=""]')
  for (const entry of entries) {
    if (shut(entry)) continue
    const scope = toValue(entry.scope) ?? null
    if (entry.scope !== undefined && !scope?.contains(target)) continue
    if (topModal.value && !entry.overModals && !topModal.value.contains(scope ?? entry.root() ?? null)) continue
    for (const shortcut of toValue(entry.list)) {
      if (!shortcut.run || shortcut.when === false || (field && !shortcut.inFields)) continue
      for (const keys of [shortcut.keys].flat() as Keys[]) {
        const presses = pressesOf(keys)
        if (worksNow(keys) && !(isPlain(presses) && isBehind(panel, scope ?? entry.root()))) yield { entry, shortcut, scope, presses }
      }
    }
  }
}

/** The first half of `'g t'`, whose it can be, and until when the second one counts. */
let begun: { name: string; by: Entry[]; timer: ReturnType<typeof setTimeout> } | undefined
const pause = 1000
/** The key that has ended a pair, until another press: held on it is still that one, and not what the letter means alone. */
let ended: string | undefined

function begin(name?: string, by: Entry[] = []): void {
  clearTimeout(begun?.timer)
  begun = name === undefined ? undefined : { name, by, timer: setTimeout(() => (begun = undefined), pause) }
}

/** The inner scope first, then the later one. */
const best = (found: Found[]): Found | undefined => found.reduce<Found | undefined>((one, other) => (!one || !one.scope || (other.scope !== null && one.scope.contains(other.scope)) ? other : one), undefined)

function find(target: Element, event: KeyboardEvent): Found | 'begun' | undefined {
  const all = [...inReach(target)]
  for (const name of namesOf(event)) {
    if (takes(target, name, event)) {
      // Unless the list asked for it itself: J and K in a list of choices. A menu keeps its letters, also
      // one that stands in a row of such a list, and so does a list in a panel that lies over the page.
      const menu = target.closest('[role="menu"], [role="menubar"], [popover]')
      const own = best(all.filter(({ scope, presses }) => scope !== null && (!menu || menu.contains(scope)) && presses.length === 1 && matches(presses[0]!, name, event) && name.length === 1))
      if (own) return own
      continue
    }
    // A second press ends the pair, not the first one that is held: "g g".
    const second = begun && !event.repeat && best(all.filter(({ entry, presses }) => presses.length === 2 && begun!.by.includes(entry) && presses[0]!.key === begun!.name && matches(presses[1]!, name, event)))
    if (second) return second
    const only = best(all.filter(({ presses }) => presses.length === 1 && matches(presses[0]!, name, event)))
    if (only) return only
    const pairs = all.filter(({ presses }) => presses.length === 2 && matches(presses[0]!, name, event))
    if (pairs.length > 0) {
      // Held it began once: the time for the second one runs from the press.
      if (!event.repeat) begin(name, pairs.map(({ entry }) => entry))
      return 'begun'
    }
  }
  return undefined
}

function onKeydown(event: KeyboardEvent): void {
  if (['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock'].includes(event.key)) return
  // Somebody had a use for it. While an input method composes, keys choose characters; 229 is how Safari
  // reports the last one. Either way the pair that was begun is over.
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return begin()
  if (event.repeat && ended === event.code) return event.preventDefault()
  ended = undefined
  const target = event.composedPath()[0]
  if (!(target instanceof Element)) return
  // Escape closes an open panel; the next one is for us.
  if (event.key === 'Escape' && panelOpen()) return
  const found = find(target, event)
  if (found === 'begun') return event.preventDefault()
  begin()
  if (!found) return
  // Also when a held key does nothing more: the browser would do its own ("save page") instead.
  event.preventDefault()
  if (found.presses.length === 2) ended = event.code
  if (!event.repeat || found.shortcut.repeat) found.shortcut.run?.(event)
}

function panelOpen(): boolean {
  return [...document.querySelectorAll('[popover="auto"], [popover=""]')].some((panel) => panel.matches(':popover-open'))
}

// ---- How keys are written ----

const names: Readonly<Record<string, string>> = {
  escape: 'ui.keyEscape', space: 'ui.keySpace', enter: 'ui.keyEnter', tab: 'ui.keyTab', backspace: 'ui.keyBackspace', delete: 'ui.keyDelete',
  home: 'ui.keyHome', end: 'ui.keyEnd', pageup: 'ui.keyPageUp', pagedown: 'ui.keyPageDown',
  arrowup: 'ui.keyUp', arrowdown: 'ui.keyDown', arrowleft: 'ui.keyLeft', arrowright: 'ui.keyRight',
}

/** The word on the key, on this computer's keyboard: "Cmd" or "Ctrl", "Strg" in German. */
export function keyName(key: string, t: (key: string) => string): string {
  if (key === 'mod') return isApple() ? 'Cmd' : t('ui.keyCtrl')
  if (key === 'ctrl') return isApple() ? 'Ctrl' : t('ui.keyCtrl')
  if (key === 'alt') return isApple() ? 'Option' : 'Alt'
  if (key === 'shift') return t('ui.keyShift')
  return key in names ? t(names[key]!) : key.toUpperCase()
}

/** For `aria-keyshortcuts` on the control that does the same. Nothing while the person has turned such keys off, and nothing for two keys after each other: they cannot be said there. */
export function ariaKeys(keys: Keys): string | undefined {
  const [press, second] = pressesOf(keys)
  if (!press || second || !worksNow(keys)) return undefined
  const aria: Readonly<Record<string, string>> = {
    mod: isApple() ? 'Meta' : 'Control', ctrl: 'Control', alt: 'Alt', shift: 'Shift',
    arrowup: 'ArrowUp', arrowdown: 'ArrowDown', arrowleft: 'ArrowLeft', arrowright: 'ArrowRight', pageup: 'PageUp', pagedown: 'PageDown', '+': 'Plus',
  }
  return [...press.modifiers, press.key].map((key) => aria[key] ?? key.charAt(0).toUpperCase() + key.slice(1)).join('+')
}
