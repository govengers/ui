// The question before something nobody can take back, as one call: `await confirm({ title, action, run })`.
// It draws its own Dialog, so a page keeps no open flag, no "which one was it" and no error for it.
import { getCurrentInstance, h, onScopeDispose, render } from 'vue'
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
  /** Does it. The dialog stays until it answered, and says why when it was refused. */
  run?: (() => unknown) | undefined
}

/** In the setup of a component. The answer is true once `run` went through, false when the person did not want to. */
export function useConfirm(): (request: ConfirmRequest) => Promise<boolean> {
  const component = getCurrentInstance()
  if (!component) throw new Error('useConfirm() is called in the setup of a component')
  const place = document.createElement('div')
  let asked = 0
  onScopeDispose(() => {
    render(null, place)
    place.remove()
  })
  return (request) => new Promise((answer) => {
    document.body.append(place)
    const dialog = h(Confirm, { key: ++asked, request, answer })
    // The texts, the router and the plugins of the application it is asked in.
    dialog.appContext = component.appContext
    render(dialog, place)
  })
}
