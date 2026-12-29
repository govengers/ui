// The filing form as data: what it asks for a type, what it begins with, what it sends. The folder
// follows the other answers until somebody chooses one. What was filled in waits while another document is
// open, for somebody looks up in one paper what is missing in the next; and it is there again after Undo.
import { computed, reactive, ref, type ComputedRef, type Ref } from 'vue'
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

export function useFiling(document: ShownDocument, given: { customers: () => readonly Id[]; exists: (folder: Id) => boolean }): FilingForm {
  const { answers, values, looked, chosen } = beginOrGoOn(`filing ${document.id}`, () => ({
    answers: reactive({ title: document.title, type: document.type, partner: document.partner, date: document.date, tags: [...document.tags] }),
    values: reactive<Record<string, string>>(Object.fromEntries(document.fields.map(({ key, value }) => [key, value]))),
    looked: reactive(new Set<FieldKey>()),
    chosen: ref<Id | null>(),
  }))
  const asked = computed(() => (answers.type === null ? [] : askedFields[answers.type] ?? []).map((key): Asked => {
    const read = document.fields.find((field) => field.key === key)
    return { key, kind: fieldKind(key), anchor: read?.anchor ?? null, unsure: looked.has(key) ? undefined : read?.unsure, doubtful: read?.unsure !== undefined }
  }))
  const usual = computed(() => {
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
      const money = asked.value.some(({ key }) => key === 'amount') ? amount.value : undefined
      return { title: answers.title.trim(), type: answers.type!, partner: answers.partner, date: answers.date!, folder: (chosen.value ?? usual.value)!, tags: [...answers.tags], fields, ...(money === undefined ? {} : { amount: money }) }
    },
  }
}
