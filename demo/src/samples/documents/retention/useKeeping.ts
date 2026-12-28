// What Ines can do with a document whose time is over, short of destroying it: put it on hold, keep it
// longer, release it. One or many; each asks for a reason, and each can be taken back.
import { useI18n } from 'vue-i18n'
import type { Day } from '../model/types'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { calls, type ShownDocument } from '../world'

export type Act = 'hold' | 'longer' | 'release'

/** Throws when it is refused: the dialog says why. */
export function useKeeping(): (act: Act, documents: readonly ShownDocument[], given: { reason: string; until: Day }) => Promise<boolean> {
  const { t } = useI18n()
  const { run } = useCommand()
  const words = useWords()
  return (act, documents, { reason, until }) => {
    const ids = documents.map(({ id }) => id)
    const text = t(`documents.retention.done.${act}${documents.length > 1 ? 'Many' : ''}`, { title: documents[0]!.title, n: ids.length, day: words.value.day(until) })
    if (act === 'longer') return run({ text, call: calls.extendRetention, params: {}, body: { documents: ids, until, reason }, onFailure: 'throw' })
    return run({ text, call: act === 'hold' ? calls.placeHold : calls.releaseHold, params: {}, body: { documents: ids, reason }, onFailure: 'throw' })
  }
}
