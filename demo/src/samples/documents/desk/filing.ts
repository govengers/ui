// The filing form as data: what it asks for a type, what it begins with, what it sends. The folder
// follows the other answers until somebody chooses one.
import { computed, reactive, ref, type ComputedRef, type Ref } from 'vue'
import { askedFields, fieldKind, type FieldKind } from '../model/fields'
import type { DocumentType, Field, FieldKey, Id } from '../model/types'
import { usualFolder } from '../rules/recognise'
import { centsOf } from '../words'
import type { ShownDocument } from '../world'
import type { Filing } from './useDecisions'

export interface Asked {
  key: FieldKey
  kind: FieldKind
  /** Where it was read from. */
  anchor: string | null
  unsure: Field['unsure']
}
export interface FilingForm {
  answers: { title: string; type: DocumentType | null; partner: Id | null; date: string | null }
  /** The text in each field of the type. */
  values: Record<string, string>
  asked: ComputedRef<Asked[]>
  folder: Ref<Id | null>
  /** In whole cents, for the rule who approves an invoice. */
  amount: ComputedRef<number | undefined>
  /** A field somebody has looked at is no longer unsure. */
  checked(key: FieldKey): void
  filing(): Filing
}

export function useFiling(document: ShownDocument, given: { customers: () => readonly Id[]; exists: (folder: Id) => boolean; writeMoney: (cents: number) => string }): FilingForm {
  const answers = reactive({ title: document.title, type: document.type, partner: document.partner, date: document.date })
  const values = reactive<Record<string, string>>(Object.fromEntries(document.fields.map(({ key, value }) => [key, fieldKind(key) === 'money' ? given.writeMoney(Number(value)) : value])))
  const looked = reactive(new Set<FieldKey>())
  const chosen = ref<Id | null>()
  const asked = computed(() => (answers.type === null ? [] : askedFields[answers.type] ?? []).map((key): Asked => {
    const read = document.fields.find((field) => field.key === key)
    return { key, kind: fieldKind(key), anchor: read?.anchor ?? null, unsure: looked.has(key) ? undefined : read?.unsure }
  }))
  const usual = computed(() => {
    const untouched = answers.type === document.type && answers.partner === document.partner && answers.date === document.date
    const folder = untouched ? document.suggestedFolder : usualFolder(answers.type, answers.partner, answers.date, given.customers())
    // The first paper of a year comes before the year has a folder.
    return [folder, folder?.replace(/-\d{4}$/, '')].find((id) => id != null && given.exists(id)) ?? null
  })
  const amount = computed(() => centsOf(values['amount'] ?? ''))
  return {
    answers, values, asked, amount,
    folder: computed({ get: () => (chosen.value === undefined ? usual.value : chosen.value), set: (folder) => { chosen.value = folder } }),
    checked: (key) => { looked.add(key) },
    filing() {
      const fields = Object.fromEntries(asked.value.filter(({ key }) => key !== 'amount').map(({ key, kind }) => [key, kind === 'money' ? String(centsOf(values[key] ?? '') ?? '') : values[key] ?? '']))
      const money = asked.value.some(({ key }) => key === 'amount') ? amount.value : undefined
      return { title: answers.title.trim(), type: answers.type!, partner: answers.partner, date: answers.date!, folder: (chosen.value ?? usual.value)!, fields, ...(money === undefined ? {} : { amount: money }) }
    },
  }
}
