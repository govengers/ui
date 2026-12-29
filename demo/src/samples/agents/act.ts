// From a press to a command: done, said in a toast that offers to take it back, and answered by Ctrl or
// Cmd Z. What is refused comes back as a sentence, and the view says it where it belongs.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { errorText } from '../../../../ui/submit'
import { useUndo } from '../../../../ui/undo'
import { useSample } from '../sample'
import { commands, perform, type CommandName, type InputOf, type Performed, type Refusal, type Said, type TakeBack } from './commands'
import type { State } from './model'
import { advance } from './play/advance'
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
  const { state, commit, now, lostSince, heldSince } = useStore()
  const { time, when } = useWords()
  const busy = ref(false)
  /** What the server is asked last while it takes its time. */
  let last: { asked: string; answer: Promise<Refused | null> } | undefined

  const sentenceOf = ({ key, params = {} }: Said): string => t(key, typeof params['at'] === 'number' ? { ...params, at: when(params['at']) } : params, Number(params['n'] ?? 1))
  const say = (refusal: Refusal): Refused => ({ text: sentenceOf(refusal), at: refusal.at })
  /** Undo and Redo ask the server, too. */
  function reach(): void { if (lostSince.value !== null) throw sentence(t('agents.refused.offline', { time: time(lostSince.value) })) }
  function goBack(way: TakeBack): void {
    reach()
    // While live updates are held the runs have gone on all the same: money that has left does not come back because nobody has looked.
    const isLate = heldSince.value !== null && way(advance(state.value, now()), now()) === undefined
    const before = isLate ? undefined : way(state.value, now())
    if (before === undefined) throw sentence(t('agents.refused.tooLate'))
    commit(before)
  }

  /**
   * Runs a command of commands/. null when it went through. With something to say (`said`) it can be
   * taken back from the toast; a small one (a tick, a thumb) is taken back where it was made.
   * While a slow server still answers, the same press again is the same call, and anything else waits for its turn.
   */
  function act<Name extends CommandName>(name: Name, input: InputOf<Name>): Promise<Refused | null> {
    const asked = JSON.stringify([name, input])
    if (busy.value && last?.asked === asked) return last.answer
    const answer = carryOut(name, input, busy.value ? last?.answer : undefined)
    last = { asked, answer }
    return answer
  }
  async function carryOut<Name extends CommandName>(name: Name, input: InputOf<Name>, before: Promise<unknown> | undefined): Promise<Refused | null> {
    if (before !== undefined) await before.catch(() => undefined)
    if (show.value === 'slow') {
      busy.value = true
      await new Promise((resolve) => setTimeout(resolve, 1500))
      busy.value = false
    }
    // The connection may have gone while the server took its time.
    if (lostSince.value !== null) return { text: t('agents.refused.offline', { time: time(lostSince.value) }) }
    if (show.value === 'refuse') return { text: t('agents.refused.server') }
    const on = (state: State): Performed => perform<InputOf<Name>>(commands[name] as never, state, input, now())
    // While live updates are held somebody else may have been faster: what is decided counts, though it is not shown yet.
    const run = (): Performed => {
      const meanwhile = heldSince.value === null ? undefined : on(advance(state.value, now()))
      return meanwhile !== undefined && 'refused' in meanwhile ? meanwhile : on(state.value)
    }
    const outcome = run()
    if ('refused' in outcome) return say(outcome.refused)
    if (outcome.said === undefined) {
      commit(outcome.state)
      return null
    }
    // Runs again when it is done again: from the state as it is then.
    try {
      await change({
        text: sentenceOf(outcome.said),
        do() {
          reach()
          const again = run()
          if ('refused' in again) throw sentence(say(again.refused).text)
          commit(again.state)
          return again.undo
        },
        undo: goBack,
        onFailure: 'throw',
      })
      return null
    } catch (failure) {
      // It did not go through after all: said where it was pressed, like everything that is refused.
      return { text: errorText(failure, t) }
    }
  }
  return { act, busy }
}
