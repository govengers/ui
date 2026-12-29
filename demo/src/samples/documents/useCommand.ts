// How a view changes something: one call with its way back, and a refusal as the sentence that says
// why. `run` is true when it went through; the toast offers Undo, and Ctrl or Cmd + Z does the same.
import { useI18n } from 'vue-i18n'
import { ApiError, type MutationTarget } from '@/api/runtime'
import { useLiveConnection } from '@/api/vue'
import { useUndo, type Change } from '../../../../ui/undo'
import { calls } from './world'
import { stopped, useWords } from './words'

type Answer = Record<string, unknown>
export interface Command<Parameters, Body> {
  /** What happened, as the toast says it. It may name what the answer brought: the number of a version. */
  text: string | ((answer: Answer | undefined) => string)
  /** What it says once that was taken back; without it the text is quoted. */
  undone?: string | undefined
  /** Words of it that lead to where the thing is now: its folder. */
  link?: Change<unknown>['link']
  call: MutationTarget<Parameters, Body, any>
  params: Parameters
  body: Body
  /** What the server answered, before anything else follows: the id of a new row. */
  answered?: ((answer: Answer) => void) | undefined
  /** After it was taken back, for a view that wants to show it again. */
  back?: (() => void) | undefined
  /** `throw` for a form that says it beside its button (useSubmit); else a toast does. */
  onFailure?: 'toast' | 'throw'
}

/** Something that is no call and can be taken back all the same: an upload. */
export interface Act extends Pick<Command<never, never>, 'text' | 'undone' | 'link' | 'answered' | 'back' | 'onFailure'> { do: () => Promise<unknown> }

export interface Commands {
  run<Parameters extends object, Body>(command: Command<Parameters, Body>): Promise<boolean>
  act(act: Act): Promise<boolean>
  /** For what nobody can take back: asked before, never offered as Undo. What was done before it cannot be undone any more. */
  runForGood<Parameters extends object, Body>(call: MutationTarget<Parameters, Body, any>, params: Parameters, body: Body): Promise<void>
  explain(failure: unknown): unknown
}

export function useCommand(): Commands {
  const { t, te } = useI18n()
  const connection = useLiveConnection()
  const words = useWords()
  const { change, clear } = useUndo()

  /** The refusal with our sentence as its message: whatever shows an error quotes it. */
  function explain(failure: unknown): unknown {
    if (!(failure instanceof ApiError)) return failure
    const { reason, ...about } = failure.fields
    const key = `documents.refused.${reason}`
    if (reason === undefined || !te(key, 'en')) return failure
    const { at, until, ...rest } = about
    const message = stopped(t(key, { ...rest, ...(at === undefined ? {} : { at: words.value.since(at) }), ...(until === undefined ? {} : { until: words.value.day(until) }) }))
    return new ApiError(failure.status, { code: failure.code, message })
  }
  async function send<Parameters extends object, Body>(call: MutationTarget<Parameters, Body, any>, params: Parameters, body: Body): Promise<Answer> {
    try {
      return await connection.value.call(call, params, body) as Answer
    } catch (failure) {
      throw explain(failure)
    }
  }
  const act = ({ text, undone, link, do: go, answered, back, onFailure = 'toast' }: Act): Promise<boolean> => {
    let last: Answer | undefined
    return change({
      get text() { return typeof text === 'string' ? text : text(last) },
      undone, link, onFailure,
      async do() {
        last = await go() as Answer
        answered?.(last)
        return last
      },
      async undo({ undo }) {
        await send(calls.undo, {}, { undo: String(undo) })
        back?.()
      },
    })
  }
  return {
    explain,
    act,
    run: ({ call, params, body, ...said }) => act({ ...said, do: () => send(call, params, body) }),
    async runForGood(call, params, body) {
      await send(call, params, body)
      clear()
    },
  }
}
