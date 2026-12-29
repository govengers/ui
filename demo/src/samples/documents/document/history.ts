// What happened to a document as the block Activity tells it: who, what, when, and the values that
// changed as people write them.
import { useI18n } from 'vue-i18n'
import type { ActivityEntry } from '../../../../../ui/blocks/Activity/activity'
import type { Field, FieldKey, Id } from '../model/types'
import { partnerOf } from '../model/partners'
import { personOf } from '../model/people'
import { useWords } from '../words'
import type { HistoryEntry } from '../world'
import { documentAt } from './address'

export function useHistory(): (id: Id, history: readonly HistoryEntry[], names: Record<Id, string>) => ActivityEntry[] {
  const { t, te } = useI18n()
  const words = useWords()
  /** The value of a field, of the row or of the page, as people write it. */
  function written(field: HistoryEntry['field'], value: string | undefined, names: Record<Id, string>): string | undefined {
    if (!value) return undefined
    if (field === 'type') return t(`documents.words.type.${value}`)
    if (field === 'partner') return partnerOf(value).name
    if (field === 'owner') return personOf(value).name
    if (field === 'date') return words.value.day(value)
    return field === 'title' || field === 'paperCopy' ? value : words.value.value({ key: field as FieldKey, value, anchor: null } satisfies Field, names)
  }
  return (id, history, names) => history.map((entry): ActivityEntry => {
    const { by, at, what, field, from, to, said, version, copyOf, note } = entry
    const key = what === 'version' && copyOf !== undefined ? 'copied' : what === 'arrived' ? `arrived.${to}` : what
    const object = note !== undefined
      ? { label: note.place.replace(' ', '\u00a0') || t('documents.document.did.thePage'), to: documentAt(id, { tab: 'activity', note: note.id, version }) }
      : version !== undefined ? { label: t('documents.words.version', { n: version }), to: documentAt(id, { tab: 'versions', version }) } : undefined
    const label = field === undefined ? '' : t(te(`documents.words.field.${field}`, 'en') ? `documents.words.field.${field}` : `documents.document.${field}`)
    return {
      id: entry.id, at, what: t(`documents.document.did.${key}`, { object: '{object}', to: what === 'keptLonger' ? words.value.day(to!) : to, from, copyOf }),
      ...(by === '' ? {} : { by }), ...(object === undefined ? {} : { object }), ...(said ? { text: said } : {}),
      ...(what === 'changed' ? { changes: [{ field: label, from: written(field, from, names), to: written(field, to, names) }] } : {}),
      ...(what === 'tagged' ? { changes: [{ field: t('documents.document.tags'), from: from || undefined, to: to || undefined }] } : {}),
      ...(what === 'sentBack' ? { tone: 'warning' as const } : {}),
    }
  })
}
