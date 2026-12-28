// The question before something nobody can take back, as one call: `await confirm({ title, action, run })`.
// It draws its own Dialog, so a page keeps no open flag, no "which one was it" and no error for it.
import { getCurrentInstance, h, onScopeDispose, render, type AppContext } from 'vue'
import { followPresses } from '../modal'
import Confirm from './Confirm.vue'

export interface ConfirmRequest {
  /** Names act and object: "Void invoice 2026-0417?" */
  title: string
  /** What follows from it, in one or two sentences. */
  text?: string | undefined
  /** The button, the act in the words of the title: "Void invoice". */
  action: string
  /** The harmless answer, when "Cancel" could mean the act itself: "Keep the booking". */
  cancel?: string | undefined
  /** It cannot be taken back: the button is red, a screen reader hears an alert. */
  danger?: boolean | undefined
  /** `data-action` of the button: the name of the call. */
  call?: string | undefined
  /** For what costs dearly: this has to be typed first, the name of the thing. */
  type?: string | undefined
  /** Does it. The dialog stays until it answered, and says why when it was refused: the server's own sentence, or one for its status (`errorText` of ui/submit.ts). */
  run?: (() => unknown) | undefined
}

/** Questions so far: each has ids of its own. */
let asked = 0

/**
 * The texts, the router and the plugins of the application it is asked in. Each question is a tree of
 * its own for Vue, which begins to count its ids anew: with the ids of the page, its title would name
 * another dialog, and its label another field.
 */
function contextOf(app: AppContext): AppContext {
  const config = Object.assign(Object.create(app.config) as AppContext['config'], { idPrefix: `${app.config.idPrefix ?? 'v'}-ask${++asked}` })
  return Object.assign(Object.create(app) as AppContext, { config })
}

/** In the setup of a component. The answer is true once `run` went through, false when the person did not want to. */
export function useConfirm(): (request: ConfirmRequest) => Promise<boolean> {
  const component = getCurrentInstance()
  if (!component) throw new Error('useConfirm() is called in the setup of a component')
  /** One for each question, true once it has its answer: a second one, asked while the first still runs, lies over it. */
  const places = new Map<HTMLElement, boolean>()
  function clear(place: HTMLElement): void {
    render(null, place)
    place.remove()
    places.delete(place)
  }
  followPresses()
  onScopeDispose(() => { for (const place of [...places.keys()]) clear(place) })
  return (request) => new Promise((resolve) => {
    // Those before it stayed for their way out.
    for (const [place, answered] of [...places]) if (answered) clear(place)
    const place = document.body.appendChild(document.createElement('div'))
    places.set(place, false)
    const answer = (went: boolean): void => {
      if (places.has(place)) places.set(place, true)
      resolve(went)
    }
    const dialog = h(Confirm, { request, answer })
    dialog.appContext = contextOf(component.appContext)
    render(dialog, place)
  })
}
