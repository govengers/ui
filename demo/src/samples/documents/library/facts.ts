// What a row and the preview say of a document beside its name: where it stands when that is not the
// normal case, and how long it is kept.
import type { Mark } from '../marks'
import { stateMarks } from '../marks'
import { me, personOf } from '../model/people'
import type { Words } from '../words'
import type { ShownDocument } from '../world'

export type Say = (key: string, named?: Record<string, unknown>) => string

/** null: approved, or simply filed. In a row a colleague is called by the first name, everybody here knows who that is. */
export function standing({ state, hold, waitingFor: names }: ShownDocument, t: Say, inRow = false): (Pick<Mark, 'icon' | 'tone'> & { text: string }) | null {
  if (hold !== null) return { icon: 'lock', tone: 'warning', text: t('documents.library.held') }
  if (state === 'approved' || state === 'filed') return null
  const { icon, tone, word } = stateMarks[state]
  const waitingFor = inRow ? names?.replace(/(\S+) [^,]+/g, '$1') : names
  if (state === 'inApproval' && names === personOf(me).name) return { icon, tone: 'warning', text: t('documents.library.waitsYou') }
  const text = waitingFor && state === 'inApproval' ? t('documents.library.waits', { person: waitingFor }) : waitingFor && state === 'sentBack' ? t('documents.library.back', { person: waitingFor }) : t(word)
  return { icon, tone, text }
}
export function keptFor({ keepUntil, retention, due }: ShownDocument, words: Words, t: Say): string | undefined {
  if (keepUntil !== null) return t(due ? 'documents.library.overdue' : 'documents.library.until', { day: words.day(keepUntil) })
  return retention === 'contracts' ? t('documents.library.runs') : retention === 'inUse' ? t('documents.library.inUse') : undefined
}
/** Why it cannot go to the trash, or undefined when it can. */
export function whyNot({ kept }: ShownDocument, words: Words, t: Say): string | undefined {
  if (kept === null) return undefined
  if (kept.reason === 'kept') return t('documents.library.keptUntil', { day: words.day(kept.until) })
  if (kept.reason === 'hold') return t('documents.library.keptHold', { reason: kept.text })
  return t(kept.reason === 'approval' ? 'documents.library.keptApproval' : 'documents.library.keptRuns')
}
