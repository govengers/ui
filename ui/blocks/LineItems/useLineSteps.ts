// useLineSteps: how a change to the lines becomes a step that can be taken back. What takes something away
// or changes much at once says so in a toast and stands in the history of the application; what is in
// sight anyway, a cell or a line that was moved by key, is only taken back by key.
import { getCurrentInstance, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { own } from '../../changed'
import { rememberFocus } from '../../focus'
import { toast } from '../../Toast/toast'
import { useUndo, type Undo } from '../../undo'
import { createTrail, type Step, type Trail } from './trail'

export interface LineSteps extends Trail {
  /** With a toast. `act` does it and answers the way back. */
  loud: (text: string, act: () => () => void) => void
  /** Without one. Both ways answer whether they did something; it does nothing yet. */
  quiet: (does: () => boolean, back: () => boolean) => Step
  /** Another paper lies here now: no step before this one counts for it. */
  renew: () => void
}

/** As long as the history of the application offers it, in ms. */
const offered = 10_000

/** An application without a history still has its toast. */
function historyHere(): Undo | undefined {
  try { return useUndo() } catch { return undefined }
}

/** `slide`: right before rows get new places. */
export function useLineSteps(slide: () => void): LineSteps {
  const { t } = useI18n()
  const instance = getCurrentInstance()
  const history = historyHere()
  const trail = createTrail()
  let paper = 0

  function loud(text: string, act: () => () => void): void {
    const on = paper
    const step: Step = { back: () => false, forth: () => false }
    const forth = (): (() => void) => {
      slide()
      trail.did(step)
      return act()
    }
    const back = (way: () => void): void => {
      // The lines were left meanwhile: nobody would see it, or it would land on another paper.
      if (instance?.isUnmounted || paper !== on) throw Object.assign(new Error(t('ui.linesLeft')), { status: 410 })
      const focus = rememberFocus()
      slide()
      way()
      trail.undid(step)
      void nextTick(focus)
    }
    if (history) {
      step.back = () => history.undoable.value !== undefined && (void history.undo(), true)
      step.forth = () => history.redoable.value !== undefined && (void history.redo(), true)
      return void history.change({ text, do: forth, undo: back })
    }
    const focus = rememberFocus()
    let way = own(forth)
    void nextTick(focus)
    step.back = () => (own(() => back(way)), true)
    step.forth = () => (own(() => (way = forth())), true)
    toast({ key: 'undo', message: text, duration: offered, action: { label: t('ui.undo'), run: () => void (paper === on && !instance?.isUnmounted && step.back()) } })
  }

  function quiet(does: () => boolean, back: () => boolean): Step {
    const way = (act: () => boolean, pile: (step: Step) => void) => (): boolean => {
      slide()
      const did = own(act)
      if (did) pile(step)
      return did
    }
    const step: Step = { back: way(back, trail.undid), forth: way(does, trail.did) }
    return step
  }

  return { ...trail, loud, quiet, renew: () => { paper += 1; trail.clear() } }
}
