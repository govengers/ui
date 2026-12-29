// The agent surface of an application (D23, D24): what a page is for, what it can do, and the
// steps the visual driver executes. Declared statically next to the pages, bound at runtime.
import { topModal } from '../modal'

/** One thing a page can do; `name` equals the livewire call name so chat, driver and server share it. */
export interface AgentAction {
  name: string
  /** One sentence for the model: what happens and when to use it. */
  description: string
  /** Parameter names to a one-line description; the form fields carry the same `name`s. */
  params?: Record<string, string>
  /** The page that offers it, `<area>.<page>`. */
  page: string
  /** Whether it changes data. Only `false` lets drive mode press it without asking first (D27, D52): left out counts as true. */
  mutating?: boolean
}

/** What a page is for, from the route's meta. */
export interface AgentPage {
  page: string
  title: string
  intent: string
  /** Route path with params, for `navigate`. */
  path: string
  params?: Record<string, string>
}

export interface AppMap {
  generatedAt: string
  pages: AgentPage[]
  actions: AgentAction[]
}

/** A target on screen: by action name, by field name, or by page. */
export type DriveTarget =
  | { action: string }
  | { field: string }
  | { page: string }
  | { selector: string }

/** What every step can say: `say` while the agent does it ("Searching for Hartwig Metallbau"), `ask` when the person does it. */
interface Said { say?: string; ask?: string }

/** One step of a guide or drive plan (D25, D28). */
export type DriveStep =
  | ({ kind: 'navigate'; path: string } & Said)
  | ({ kind: 'spotlight'; target: DriveTarget; say: string } & Said)
  /** `until`: what a press brings, for one that is done by another way as well, Enter in the field of a search. A Tour goes on when it is there. */
  | ({ kind: 'click'; target: DriveTarget; until?: DriveTarget } & Said)
  /** A text, an option of a Select or a Combobox, `true` or `false` for a Checkbox or a Switch. */
  | ({ kind: 'fill'; target: DriveTarget; value: string } & Said)
  | ({ kind: 'pause'; target: DriveTarget; say: string } & Said)
  /** Until the target is there: the answer of a call, a row that has to arrive. */
  | ({ kind: 'wait'; target: DriveTarget } & Said)
  /**
   * Keys on the target, for what has no button: a card that is moved, Undo. Named as `KeyboardEvent.key` has them, `Space`
   * for the space bar, `Shift+` and `Mod+` (Ctrl, on a Mac Command) before one. Done once `until` is there, by whatever way.
   * `from`: the thing at the place the keys begin at. Where somebody has put it elsewhere, Undo brings it back there first.
   * `clear`: what the sentence speaks of elsewhere on the page. The card of a Tour does not lie on it.
   */
  | ({ kind: 'keys'; target: DriveTarget; keys: readonly string[]; until: DriveTarget; from?: DriveTarget; clear?: DriveTarget } & Said)

/** A step that stands at a place on the page. */
export type PlacedStep = Exclude<DriveStep, { kind: 'navigate' }>

export interface DrivePlan {
  goal: string
  steps: DriveStep[]
}

/**
 * Where a plan stands for the person who follows it, counted in steps with a `say`: one without a word
 * belongs to the spoken step before it.
 */
export function placeOf(plan: DrivePlan, index: number): { n: number; total: number } {
  const spoken = plan.steps.flatMap((step, position) => (step.say ? [position] : []))
  return { n: Math.max(1, spoken.filter(position => position <= index).length), total: Math.max(1, spoken.length) }
}

export function selectorOf(target: DriveTarget): string {
  if ('action' in target) return `[data-action="${target.action}"]`
  if ('field' in target) return `[name="${target.field}"], [data-field="${target.field}"]`
  if ('page' in target) return `[data-page="${target.page}"]`
  return target.selector
}

/** Drawn on the page. `checkVisibility` says no to an element without a box of its own: ask what is in it. */
function visible(element: Element): boolean {
  if (element.checkVisibility?.({ visibilityProperty: true } as CheckVisibilityOptions) ?? true) return true
  return getComputedStyle(element).display === 'contents' && [...element.children].some(visible)
}

/** The modal dialog on top: the rest of the page is inert under it. */
export function openDialog(): HTMLElement | null {
  return topModal.value ?? [...document.querySelectorAll<HTMLElement>('dialog:modal')].at(-1) ?? null
}

/** What a step was to bring is there. Not while something is in the hand still: a card is drawn where it would land. */
export const came = (until: DriveTarget): boolean => document.querySelector('[data-lifted]') === null && resolveTarget(until) !== null

/**
 * The element a target means on screen: the first one a person can see and reach. A list page has one
 * `data-action="deleteCustomer"` per row menu, all in the DOM and hidden until opened; a dialog's
 * submit shares its name with the button behind it, and behind an open dialog nothing can be reached.
 */
export function resolveTarget(target: DriveTarget, root: ParentNode = document): HTMLElement | null {
  const dialog = openDialog()
  const scope = dialog && root.contains(dialog) ? dialog : root
  const selector = selectorOf(target)
  const own = scope === dialog && dialog.matches(selector) ? [dialog] : []
  return [...own, ...scope.querySelectorAll<HTMLElement>(selector)].find(element => !element.closest('[inert]') && visible(element)) ?? null
}
