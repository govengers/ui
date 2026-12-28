// From a press to a command: it is done, said in a toast with Undo, and can be taken back with the
// keys. What is refused is said as a sentence instead.
import { useI18n } from 'vue-i18n'
import { errorText } from '../../../../ui/submit'
import { toast } from '../../../../ui/Toast/toast'
import { useUndo } from '../../../../ui/undo'
import { Refused } from './server'
import type { Inverse } from './state'

/** The shape `errorText` of ui/submit.ts reads: a server that wrote the sentence itself, or one that broke. */
export class Said extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export function useAct() {
  const { t } = useI18n()
  const { change } = useUndo()

  /** Runs a command and turns a refusal into a sentence. For what stands in a form or on a card: there the caller shows it. */
  async function ask<T>(command: () => T | Promise<T>): Promise<T> {
    try {
      return await command()
    } catch (failure) {
      if (failure instanceof Refused) throw new Said(t(`chat.refused.${failure.reason}`, failure.details), failure.reason === 'server' ? 503 : 409)
      throw failure
    }
  }
  /** Runs a command that can be undone. True when it went through. With `throw` a refusal goes on to the form it came from. */
  const act = (text: string, command: () => Inverse | Promise<Inverse>, onFailure: 'toast' | 'throw' = 'toast'): Promise<boolean> => change({ text, do: (): Promise<Inverse> => ask(command), undo: (inverse: Inverse) => inverse(), onFailure })

  /** For what is taken back by pressing it again: nothing is said unless it was refused. */
  const quietly = (command: () => unknown): Promise<void> => ask(command).then(() => undefined, (failure: unknown) => void toast({ message: errorText(failure, t), variant: 'danger' }))

  return { ask, act, quietly }
}
