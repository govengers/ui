// The two lists of the details: what was read from the page, and what the archive knows about it. Each
// value says how it is changed; what was saved is said in the toast, with the way back.
import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLive } from '@/api/vue'
import type { Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import { folderPlace } from '../library/address'
import { fieldKind } from '../model/fields'
import { pathText } from '../model/folders'
import { partners } from '../model/partners'
import { people } from '../model/people'
import { documentTypes, type Field, type FieldKey } from '../model/types'
import { useFacts, type Fact } from '../parts/facts'
import { printDay, printMoney, readPrinted } from '../papers/print'
import { wordsBefore } from '../rules/compare'
import { classOf } from '../rules/retention'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { calls, live, type Changes, type DocumentData } from '../world'
import { documentAt } from './address'

/** Who it is from, or with whom: what the page calls the company of the document. */
const companies: readonly FieldKey[] = ['supplier', 'landlord', 'customer', 'insurer', 'sender']

export interface Details {
  read: ComputedRef<(Fact & Description)[]>
  archive: ComputedRef<Description[]>
  save(key: string, value: string): Promise<unknown>
  tag(tags: string[]): Promise<unknown>
}

/** A path goes on in the next line after its stroke, never before it. */
const breaking = (path: string): string => path.replaceAll(' / ', '\u00a0/ ')

/** `since`: an older version is on the screen, and this has changed from there to the current one. */
export function useDetails(data: () => DocumentData, since: () => Changes | null): Details {
  const { t } = useI18n()
  const words = useWords()
  const { run } = useCommand()
  const folders = useLive(live.folders)
  const facts = useFacts(() => data().document.fields, () => data().names)
  const text = (key: string, named: Record<string, unknown> = {}): string => t(`documents.document.${key}`, named)
  const companyOptions = partners.map(({ id, name, what }) => ({ value: id, label: name, hint: what }))

  /** What stood at its place in the older version, said as the current one is; null when it had none. */
  function then({ anchor, value }: Fact, field: Field): string | null {
    const change = since()?.list.find(({ id }) => id === anchor?.split('.')[0])
    if (change === undefined) return value
    const kind = fieldKind(field.key)
    const before = wordsBefore(change, kind === 'day' ? printDay(field.value) : kind === 'money' ? printMoney(Number(field.value)) : value)
    const read = before === null || kind === 'text' ? undefined : readPrinted(before.replace(/ EUR$/, ''))
    return read === undefined ? before : words.value.value({ ...field, value: String(read) })
  }
  const read = computed(() => facts.value.map((fact): Fact & Description => {
    const { document } = data()
    const field = document.fields.find(({ key }) => key === fact.key)!
    const stored = field.value
    if (companies.includes(fact.key) && stored === document.partner) return { ...fact, edit: { value: stored, options: companyOptions, required: true } }
    const kind = fieldKind(fact.key)
    if (kind === 'document') return { ...fact, to: documentAt(stored) }
    return { ...fact, value: then(fact, field) ?? '', edit: { value: stored, required: fact.key === 'amount' } }
  }).filter(({ value }) => value !== ''))

  const kept = computed(() => {
    const { hold, keepLonger, keepUntil, type } = data().document
    if (hold !== null) return text('keptFor.hold', { text: hold.reason })
    if (keepLonger !== null) return text('keptFor.untilWhy', { day: words.value.day(keepLonger.until), why: keepLonger.reason })
    if (keepUntil !== null) return text('keptFor.until', { day: words.value.day(keepUntil) })
    const rule = classOf(type)
    return rule === undefined ? text('keptFor.open') : rule.years === null ? text('keptFor.inUse') : text('keptFor.afterEnd', { years: rule.years })
  })
  const archive = computed((): Description[] => {
    const { document } = data()
    const named = document.fields.some(({ key, value }) => companies.includes(key) && value === document.partner)
    const open = (folders.data.value ?? []).filter(({ locked }) => !locked)
    /** From the desk it goes to a folder by being filed, not by the folder alone. */
    const onDesk = document.state === 'incoming' || document.state === 'reading'
    return [
      { key: 'type', label: text('type'), value: document.type === null ? null : t(`documents.words.type.${document.type}`), empty: t('documents.words.type.none'), edit: { value: document.type ?? '', required: true, options: documentTypes.map((value) => ({ value, label: t(`documents.words.type.${value}`) })) } },
      ...(named || document.partner === null ? [] : [{ key: 'partner', label: text('partner'), value: document.fromFull, edit: { value: document.partner, options: companyOptions, required: true } }]),
      { key: 'date', label: text('date'), value: document.date && words.value.day(document.date), edit: { value: document.date ?? '', required: true } },
      { key: 'folder', label: text('folder'), value: breaking(document.path), empty: text('desk'), ...(onDesk ? {} : { edit: { value: document.folder ?? '', required: true, options: open.map(({ id }) => ({ value: id, label: breaking(pathText(open, id)) })) } }) },
      { key: 'owner', label: text('owner'), value: document.ownerName, edit: { value: document.owner, required: true, options: people.map(({ id, name, role }) => ({ value: id, label: name, hint: role, avatar: true })) } },
      { key: 'tags', label: text('tags'), value: document.tags.join(', ') || ' ' },
      { key: 'paperCopy', label: text('paperCopy'), value: document.paperCopy, empty: text('noPaper'), edit: { value: document.paperCopy ?? '' } },
      { key: 'kept', label: text('kept'), value: kept.value },
      { key: 'came', label: text('came'), value: words.value.capital(text('cameHow', { source: t(`documents.words.source.${document.source}`), when: words.value.since(document.arrivedAt) })) },
      { key: 'number', label: text('number'), value: document.id, copy: true },
    ]
  })

  const own: readonly string[] = ['type', 'partner', 'date', 'owner', 'paperCopy']
  return {
    read, archive,
    save(key, value) {
      const { id, title } = data().document
      const label = [...read.value, ...archive.value].find((each) => each.key === key)?.label ?? ''
      if (key === 'folder') return run({ text: t('documents.document.moved', { title, path: pathText(folders.data.value ?? [], value) }), link: { text: pathText(folders.data.value ?? [], value), to: folderPlace(value, {}, id) }, call: calls.moveDocuments, params: {}, body: { documents: [id], folder: value }, onFailure: 'throw' })
      const name = companies.includes(key as FieldKey) ? 'partner' : key
      return run({ text: text('saved', { field: label, title }), call: calls.updateDocument, params: { id }, body: own.includes(name) ? { [name]: value || null } : { fields: { [key]: value } }, onFailure: 'throw' })
    },
    tag: (tags) => run({ text: text('saved', { field: text('tags'), title: data().document.title }), call: calls.updateDocument, params: { id: data().document.id }, body: { tags } }),
  }
}
