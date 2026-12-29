// The filing form as data: what it asks for a type, what it begins with, what it sends. The folder
// follows the other answers until somebody chooses one. What was filled in waits while another document is
// open, for somebody looks up in one paper what is missing in the next; and it is there again after Undo.
import { computed, reactive, ref, watch, type ComputedRef, type Ref } from 'vue'
import { askedFields, fieldKind, type FieldKind } from '../model/fields'
import type { DocumentType, Field, FieldKey, Id } from '../model/types'
import { beginOrGoOn } from '../parts/begun'
import { usualFolder } from '../rules/recognise'
import type { ShownDocument } from '../world'
import type { Filing } from './useDecisions'

export interface Asked {
  key: FieldKey
  kind: FieldKind
  /** Where it was read from. */
  anchor: string | null
  unsure: Field['unsure']
  /** It was hard to read when the form opened, and stands first for as long as the form is open. */
  doubtful: boolean
}
export interface FilingForm {
  answers: { title: string; type: DocumentType | null; partner: Id | null; date: string | null; tags: string[] }
  /** What stands in each field of the type, written as in the table: cents, "2027-01-11", text. */
  values: Record<string, string>
  asked: ComputedRef<Asked[]>
  folder: Ref<Id | null>
  /** In whole cents, for the rule who approves an invoice. */
  amount: ComputedRef<number | undefined>
  /** A field somebody has looked at is no longer unsure. */
  checked(key: FieldKey): void
  filing(): Filing
}

/** What the document says of itself, as the form writes it. */
const saidBy = ({ title, type, partner, date, tags, fields }: ShownDocument) => ({
  answers: { title, type, partner, date, tags: [...tags] } satisfies FilingForm['answers'],
  values: Object.fromEntries(fields.map(({ key, value }) => [key, value])) as Record<string, string>,
})
/** Puts what the document says now where nobody has written anything else since. */
function renew<T extends object>(form: T, was: T, now: T): void {
  for (const key of Object.keys({ ...was, ...now }) as (keyof T)[]) if (String(form[key] ?? '') === String(was[key] ?? '')) form[key] = now[key]
}

/** `of`: the document, which can get another name while the form waits. */
export function useFiling(of: () => ShownDocument, given: { customers: () => readonly Id[]; exists: (folder: Id) => boolean }): FilingForm {
  const form = beginOrGoOn(`filing ${of().id}`, () => {
    const said = saidBy(of())
    return { answers: reactive(said.answers), values: reactive(said.values), looked: reactive(new Set<FieldKey>()), chosen: ref<Id | null>(), said: saidBy(of()) }
  })
  const { answers, values, looked, chosen } = form
  watch(of, (document) => {
    const now = saidBy(document)
    renew(answers, form.said.answers, now.answers)
    renew(values, form.said.values, now.values)
    form.said = saidBy(document)
  }, { immediate: true, flush: 'sync' })
  const asked = computed(() => (answers.type === null ? [] : askedFields[answers.type] ?? []).map((key): Asked => {
    const read = of().fields.find((field) => field.key === key)
    return { key, kind: fieldKind(key), anchor: read?.anchor ?? null, unsure: looked.has(key) ? undefined : read?.unsure, doubtful: read?.unsure !== undefined }
  }))
  const usual = computed(() => {
    const document = of()
    const untouched = answers.type === document.type && answers.partner === document.partner && answers.date === document.date
    const folder = untouched ? document.suggestedFolder : usualFolder(answers.type, answers.partner, answers.date, given.customers())
    // The first paper of a year comes before the year has a folder.
    return [folder, folder?.replace(/-\d{4}$/, '')].find((id) => id != null && given.exists(id)) ?? null
  })
  const amount = computed(() => (values['amount'] ? Number(values['amount']) : undefined))
  return {
    answers, values, asked, amount,
    folder: computed({ get: () => (chosen.value === undefined ? usual.value : chosen.value), set: (folder) => { chosen.value = folder } }),
    checked: (key) => { looked.add(key) },
    filing() {
      const fields = Object.fromEntries(asked.value.filter(({ key }) => key !== 'amount').map(({ key }) => [key, values[key] ?? '']))
      return { title: answers.title.trim(), type: answers.type!, partner: answers.partner, date: answers.date!, folder: (chosen.value ?? usual.value)!, tags: [...answers.tags], fields, amount: asked.value.some(({ key }) => key === 'amount') ? amount.value ?? null : null }
    },
  }
}
