// How a view changes something: one call with its way back, and a refusal as the sentence that says
// why. `run` is true when it went through; the toast offers Undo, and Ctrl or Cmd + Z does the same.
import { useI18n } from 'vue-i18n'
import { ApiError, type MutationTarget } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
import { useUndo } from '../../../../ui/undo'
import { calls } from './world'
import { useWords } from './words'

type Answer = Record<string, unknown>
export interface Command<Parameters, Body> {
  /** What happened, as the toast says it. */
  text: string
  call: MutationTarget<Parameters, Body, any>
  params: Parameters
  body: Body
  /** What the server answered, before anything else follows: the id of a new row. */
  answered?: ((answer: Answer) => void) | undefined
  /** After it was taken back, for a view that wants to show it again. */
  undone?: (() => void) | undefined
  /** `throw` for a form that says it beside its button (useSubmit); else a toast does. */
  onFailure?: 'toast' | 'throw'
}

export function useCommand(): { run<Parameters extends object, Body>(command: Command<Parameters, Body>): Promise<boolean>; explain(failure: unknown): unknown } {
  const { t, te } = useI18n()
  const connection = useLiveConnection()
  const words = useWords()
  const { change } = useUndo()

  /** The refusal with our sentence as its message: whatever shows an error quotes it. */
  function explain(failure: unknown): unknown {
    if (!(failure instanceof ApiError)) return failure
    const { reason, ...about } = failure.fields
    const key = `documents.refused.${reason}`
    if (reason === undefined || !te(key, 'en')) return failure
    const { at, until, ...rest } = about
    const message = t(key, { ...rest, ...(at === undefined ? {} : { at: words.value.since(at) }), ...(until === undefined ? {} : { until: words.value.day(until) }) })
    return new ApiError(failure.status, { code: failure.code, message })
  }
  async function send<Parameters extends object, Body>(call: MutationTarget<Parameters, Body, any>, params: Parameters, body: Body): Promise<Answer> {
    try {
      return await connection.value.call(call, params, body) as Answer
    } catch (failure) {
      throw explain(failure)
    }
  }
  return {
    explain,
    run: ({ text, call, params, body, answered, undone, onFailure = 'toast' }) => change({
      text, onFailure,
      async do() {
        const answer = await send(call, params, body)
        answered?.(answer)
        return answer
      },
      async undo({ undo }) {
        await send(calls.undo, {}, { undo: String(undo) })
        undone?.()
      },
    }),
  }
}
