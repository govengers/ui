// One mark for each state and each type, for every view: the icon, the tone and the key of the word.
// Colour never stands alone, and the normal case (approved, filed, a passed step) stays quiet.
import type { IconName } from '../../../../ui/Icon/icons'
import type { DocumentState, DocumentType } from './model/types'
import type { ShownStep } from './world'

export interface Mark {
  icon: IconName
  tone: 'neutral' | 'accent' | 'success' | 'warning' | 'danger'
  /** The key of its word in messages/words.ts. */
  word: string
}
const mark = (icon: IconName, tone: Mark['tone'], word: string): Mark => ({ icon, tone, word: `documents.words.${word}` })

export const stateMarks: Record<DocumentState, Mark> = {
  reading: mark('loader-circle', 'neutral', 'state.reading'),
  incoming: mark('inbox', 'accent', 'state.incoming'),
  draft: mark('pencil', 'neutral', 'state.draft'),
  inApproval: mark('clock', 'accent', 'state.inApproval'),
  approved: mark('check', 'neutral', 'state.approved'),
  sentBack: mark('reply', 'warning', 'state.sentBack'),
  filed: mark('folder', 'neutral', 'state.filed'),
}
export const stepMarks: Record<ShownStep['state'], Mark> = {
  done: mark('check', 'success', 'step.done'),
  now: mark('circle-dot', 'accent', 'step.now'),
  next: mark('circle', 'neutral', 'step.next'),
  sentBack: mark('reply', 'warning', 'step.sentBack'),
}
export const typeMarks: Record<DocumentType, Mark> = {
  invoice: mark('receipt-text', 'neutral', 'type.invoice'),
  offer: mark('tag', 'neutral', 'type.offer'),
  contract: mark('file-text', 'neutral', 'type.contract'),
  lease: mark('key', 'neutral', 'type.lease'),
  letter: mark('mail', 'neutral', 'type.letter'),
  bankStatement: mark('landmark', 'neutral', 'type.bankStatement'),
  annualAccounts: mark('book', 'neutral', 'type.annualAccounts'),
  inspection: mark('wrench', 'neutral', 'type.inspection'),
  temperatureLog: mark('chart-column', 'neutral', 'type.temperatureLog'),
  dataSheet: mark('info', 'neutral', 'type.dataSheet'),
  instruction: mark('list-ordered', 'neutral', 'type.instruction'),
  insurance: mark('file-check', 'neutral', 'type.insurance'),
  record: mark('file-archive', 'neutral', 'type.record'),
}
