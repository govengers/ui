// From a press to a command: done, said in a toast that offers to take it back, and answered by Ctrl or
// Cmd Z. What is refused comes back as a sentence, and the view says it where it belongs.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useUndo } from '../../../../ui/undo'
import { useSample } from '../sample'
import { commands, perform, type CommandName, type InputOf, type Refusal, type Said } from './commands'
import type { State } from './model'
import { useStore } from './store'
import { useWords } from './parts/words'

/** Said to a person: the sentence, and the id or name of what settles it. */
export interface Refused { text: string; at?: string | undefined }
/** The shape errorText() of ui/submit.ts quotes: a server that has written the sentence itself. */
const sentence = (message: string, status = 409): Error => Object.assign(new Error(message), { status })

/** For a piece that waits for a promise and shows why it was refused: Lanes, Composer, Switch. */
export async function accepted(call: Promise<Refused | null>): Promise<void> {
  const refused = await call
  if (refused !== null) throw sentence(refused.text)
}

export function useAct() {
  const { t } = useI18n()
  const { change } = useUndo()
  const { show } = useSample()
  const { state, commit, now, lostSince } = useStore()
  const { time, when } = useWords()
  const busy = ref(false)

  const sentenceOf = ({ key, params = {} }: Said): string => t(key, typeof params['at'] === 'number' ? { ...params, at: when(params['at']) } : params, Number(params['n'] ?? 1))
  const say = (refusal: Refusal): Refused => ({ text: sentenceOf(refusal), at: refusal.at })
  function goBack(way: (state: State) => State | undefined): void {
    const before = way(state.value)
    if (before === undefined) throw sentence(t('agents.refused.tooLate'))
    commit(before)
  }

  /**
   * Runs a command of commands/. null when it went through. With something to say (`said`) it can be
   * taken back from the toast; a small one (a tick, a thumb) is taken back where it was made.
   */
  async function act<Name extends CommandName>(name: Name, input: InputOf<Name>): Promise<Refused | null> {
    if (busy.value) return { text: t('agents.refused.pressed') }
    if (lostSince.value !== null) return { text: t('agents.refused.offline', { time: time(lostSince.value) }) }
    if (show.value === 'slow') {
      busy.value = true
      await new Promise((resolve) => setTimeout(resolve, 1500))
      busy.value = false
    }
    if (show.value === 'refuse') return { text: t('agents.refused.server') }
    const run = () => perform<InputOf<Name>>(commands[name] as never, state.value, input, now())
    const outcome = run()
    if ('refused' in outcome) return say(outcome.refused)
    if (outcome.said === undefined) {
      commit(outcome.state)
      return null
    }
    // Runs again when it is done again: from the state as it is then.
    await change({
      text: sentenceOf(outcome.said),
      do() {
        const again = run()
        if ('refused' in again) throw sentence(say(again.refused).text)
        commit(again.state)
        return again.undo
      },
      undo: goBack,
    })
    return null
  }
  return { act, busy }
}
