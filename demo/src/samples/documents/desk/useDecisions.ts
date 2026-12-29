// What a person can do with a document on the desk. Every one of them is one call with its way back;
// each is refused with a sentence the caller shows beside its button.
import { useI18n } from 'vue-i18n'
import { folderPlace } from '../library/address'
import type { FieldKey, DocumentType, Id, Person } from '../model/types'
import { calls, type DeskItem } from '../world'
import { useCommand, type Command } from '../useCommand'
import { useWords } from '../words'

/** What the filing form sends. */
export interface Filing {
  title: string
  type: DocumentType
  partner: Id | null
  date: string
  folder: Id
  tags: string[]
  amount?: number
  fields?: Partial<Record<FieldKey, string>>
}
export interface Decisions {
  approve: (item: DeskItem) => Promise<boolean>
  sendBack: (item: DeskItem, reason: string) => Promise<boolean>
  handOver: (item: DeskItem, to: Person, reason: string) => Promise<boolean>
  file: (item: DeskItem, filing: Filing, path: string) => Promise<boolean>
  /** A second scan, or something that is not ours. */
  discard: (item: DeskItem) => Promise<boolean>
}

/** `undone` hears which document came back, `decided` which one left. */
export function useDecisions({ decided, undone }: { decided: (id: Id) => void; undone: (id: Id) => void }): Decisions {
  const { t } = useI18n()
  const words = useWords()
  const { run } = useCommand()
  async function decide<Parameters extends object, Body>(item: DeskItem, command: Omit<Command<Parameters, Body>, 'undone' | 'back' | 'onFailure'>): Promise<boolean> {
    const { id, title } = item.document
    const done = await run({ ...command, undone: t('documents.desk.again', { title }), onFailure: 'throw', back: () => undone(id) })
    if (done) decided(id)
    return done
  }
  return {
    approve(item) {
      const { id, title } = item.document
      const { steps } = item.route!
      // The others of the same step first, then the next step.
      const now = steps.find(({ state }) => state === 'now')
      const others = now?.rule === 'all' ? now.people.filter((person) => !now.decisions.some(({ by }) => by === person.id) && words.value.person(person) === person.name) : []
      const next = others.length > 0 ? others : steps.find(({ state }) => state === 'next')?.people ?? []
      return decide(item, { text: next.length === 0 ? t('documents.desk.approved', { title }) : t('documents.desk.approvedNext', { title, people: words.value.people(next) }, next.length), call: calls.approveDocument, params: { id }, body: { version: item.document.version } })
    },
    sendBack: (item, reason) => decide(item, { text: t('documents.desk.sentBack', { title: item.document.title, person: item.route!.askedByName }), call: calls.sendBackDocument, params: { id: item.document.id }, body: { version: item.document.version, reason } }),
    handOver: (item, to, reason) => decide(item, { text: t('documents.desk.handedOver', { title: item.document.title, person: to.name }), call: calls.handOverStep, params: { id: item.document.id }, body: { version: item.document.version, to: to.id, reason } }),
    file: (item, filing, path) => decide(item, { text: t('documents.desk.filed', { path }), link: { text: path, to: folderPlace(filing.folder, {}, item.document.id) }, call: calls.fileDocument, params: { id: item.document.id }, body: filing }),
    discard: (item) => decide(item, { text: t(item.document.duplicateOf === null ? 'documents.desk.trashed' : 'documents.desk.discarded', { title: item.document.title }), call: calls.trashDocuments, params: {}, body: { documents: [item.document.id] } }),
  }
}
