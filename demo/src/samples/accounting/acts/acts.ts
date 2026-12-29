// Between a page and the commands: a change is offered back in a toast and answers to Ctrl or Cmd Z,
// a refusal becomes a sentence in the visitor's language, and the states of the bar (offline,
// refused) hold for every command alike.
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { errorText } from '../../../../../ui/submit'
import { useUndo } from '../../../../../ui/undo'
import { useWords } from '../parts/words'
import { useSample } from '../../sample'
import { Refused, type Back } from '../state/books'
import { outside } from '../state/start'

/** So long a letter waits before it leaves, in ms: as long as its Undo is offered (ui/undo.ts). */
const held = 10_000

export function useActs() {
  const { t } = useI18n()
  const { refusal } = useWords()
  const { show } = useSample()
  const history = useUndo()

  /** Runs a command. A refusal comes out with its sentence as the message, in the form a server's would have. */
  function run<T>(command: () => T): T {
    if (show.value === 'offline') throw Object.assign(new Error('no connection'), { name: 'NetworkError' })
    if (show.value === 'refuse') throw Object.assign(new Error('refused'), { status: 403, code: 'forbidden' })
    return worded(command)
  }
  /** Like `run`, for what is not a request: taking back, a check before a dialog. */
  function worded<T>(command: () => T): T {
    try {
      return command()
    } catch (failure) {
      throw failure instanceof Refused ? Object.assign(new Error(refusal(failure)), { status: failure.status, code: failure.code, reason: failure.reason }) : failure
    }
  }

  return {
    t, run, worded,
    /** Waits for the bank or the tax office. Its silence comes out as a sentence, too. */
    outside: (who: Parameters<typeof outside>[0]): Promise<void> => outside(who).catch((failure: unknown) => worded(() => { throw failure })),
    /** Any failure in words. A refusal that went through `run` has them already. */
    sentence: (failure: unknown): string => (failure instanceof Refused ? refusal(failure) : failure instanceof Error && 'reason' in failure ? failure.message : errorText(failure, t)),
    /** What can be taken back. True when it went through; `throw` hands a failure to `useSubmit`. */
    change: (text: string, command: () => Back, onFailure: 'toast' | 'throw' = 'toast'): Promise<boolean> =>
      history.change({ text, do: () => run(command), undo: (back) => worded(back), onFailure }),
    /** What goes to somebody outside. It is held back for a moment and can be stopped until then; once it has left, no Undo pretends to fetch it. */
    letter: (text: string, undone: string, command: () => Back, onFailure: 'toast' | 'throw' = 'toast'): Promise<boolean> => {
      const left = ref(false)
      let timer: ReturnType<typeof setTimeout> | undefined
      return history.change({
        text, undone, onFailure, over: () => left.value,
        do: () => {
          const back = run(command)
          timer = setTimeout(() => { left.value = true }, held)
          return back
        },
        undo: (back) => {
          worded(back)
          clearTimeout(timer)
        },
      })
    },
    /** What nobody can take back and was asked before: filing, issuing, ordering. What came before is final with it. */
    final: (command: () => unknown): void => {
      run(command)
      history.clear()
    },
  }
}
