// What somebody has begun on an issue and not sent: the next word, the answer it is for, the plan a report is
// accepted with, its title and text while they are changed. All of it belongs to that issue. It waits there
// while another one is open, another view or a narrower window, and never goes out with another issue; the word, and
// which answer it is for, also outlive a reload. An answer that needs a word (sending it back, declining it) asks
// for it at the field; then the word is that answer, however it is sent: by Enter in the field as well as by the Button.
import { effectScope, inject, provide, reactive, watch, type InjectionKey } from 'vue'
import { keepDraft, readDraft } from '../../../../../ui/blocks/Composer/draft'
import type { Acceptance } from '../server/reads'

/** An answer that waits for its word. */
export interface Pending {
  /** Which answer it is, among those to one request. */
  key: string
  /** Why the word is needed, said at its field. */
  asks: () => string
  /** The call it sends. */
  action: string
  /** Rejects when the server refuses. */
  send: (word: string) => Promise<unknown>
}
export interface Begun {
  word: string
  /** What went out with the last answer, and since when that was asked for: taken back, all of it stands there again. */
  sent: { word: string; pending: Pending | undefined; at: string | undefined } | undefined
  /** What the next word is for; undefined: it is a comment. */
  pending: Pending | undefined
  /** Its key once more, which outlives a reload as the word does; Answer makes the answer of it again. */
  meant: string | undefined
  /** What a report is accepted with (AcceptFields); undefined until its fields were seen. */
  given: Acceptance | undefined
  /** The field somebody opened to change; null while title and text are read. */
  editing: 'title' | 'text' | null
  /** What was typed there. */
  touched: { title?: string; text?: string }
  /** The text it was typed over. */
  over: string | null | undefined
  /** The answer that is on its way: a press on a Button meanwhile sends nothing. */
  sending: string | undefined
  /** Why the last one was refused, until the next is sent. */
  refused: string | undefined
}
export interface Talk {
  /** What was begun on this issue. An answer to a question (`question:FW-214`) and to a change of dates (`dates:p1`) are apart: what is meant for one colleague never goes to another. */
  of: (id: string) => Begun
  /** Puts the caret into the field for the word; what is written there is `pending`, or a comment. */
  ask: (id: string, pending?: Pending) => void
  /** The field for the word says that it is there; it answers with the end of that. */
  field: (id: string, element: { focus: () => void }) => () => void
  /** So do the fields a report is accepted with: `check` says at the field what is wrong and answers whether nothing is. */
  plan: (id: string, check: () => boolean) => () => void
  /** Whether the report can be accepted as its fields stand. */
  isPlanned: (id: string) => boolean
}

const key: InjectionKey<Talk> = Symbol('talk')
/** Where the tab keeps the word; the Composer of the issue reads and writes it there, too. */
export const draftOf = (id: string): string => `lathwork.${id}`

function begin(id: string): Begun {
  const at = draftOf(id)
  const begun: Begun = reactive({ word: readDraft(at).text, sent: undefined, pending: undefined, meant: readDraft(`${at}.for`).text || undefined, given: undefined, editing: null, touched: {}, over: undefined, sending: undefined, refused: undefined })
  watch(() => begun.word, (text) => keepDraft(at, { ...readDraft(at), text }), { flush: 'sync' })
  watch(() => begun.pending?.key, (key) => { begun.meant = key; keepDraft(`${at}.for`, { text: key ?? '', chips: [], waiting: [] }) }, { flush: 'sync' })
  return begun
}

/** Once, in the shell: it outlives the views. */
export function provideTalk(): Talk {
  const scope = effectScope()
  const begun = new Map<string, Begun>()
  const fields = new Map<string, { focus: () => void }>()
  const checks = new Map<string, () => boolean>()
  function put<Part>(parts: Map<string, Part>, id: string, part: Part): () => void {
    parts.set(id, part)
    return () => { if (parts.get(id) === part) parts.delete(id) }
  }
  const talk: Talk = {
    of(id) {
      if (!begun.has(id)) begun.set(id, scope.run(() => begin(id))!)
      return begun.get(id)!
    },
    ask(id, pending) {
      talk.of(id).pending = pending
      fields.get(id)?.focus()
    },
    field: (id, element) => put(fields, id, element),
    plan: (id, check) => put(checks, id, check),
    isPlanned: (id) => checks.get(id)?.() ?? false,
  }
  provide(key, talk)
  return talk
}

export function useTalk(): Talk {
  const talk = inject(key, undefined)
  if (talk === undefined) throw new Error('useTalk() found none: the shell provides it')
  return talk
}

/** An answer was taken back, for what was asked at that time is asked again: its word, and what that was for. A new request begins anew. */
export function takenBack(begun: Begun, at: string | undefined): void {
  const { sent } = begun
  if (sent === undefined || at === undefined || sent.at !== at) return
  if (begun.word === '') Object.assign(begun, { word: sent.word, pending: sent.pending })
  begun.sent = undefined
}

/** Sends it, and says so as long as it runs. */
export async function sends<Answer>(begun: Begun, action: string, send: () => Promise<Answer>): Promise<Answer> {
  begun.sending = action
  try {
    return await send()
  } finally {
    begun.sending = undefined
  }
}
