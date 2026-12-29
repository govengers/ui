// What a person can do with a document on the desk. Every one of them is one call with its way back;
// each is refused with a sentence the caller shows beside its button.
import { onScopeDispose } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { errorText } from '../../../../../ui/submit'
import { toast } from '../../../../../ui/Toast/toast'
import { folderPlace } from '../library/address'
import type { FieldKey, DocumentType, Id, Person } from '../model/types'
import { calls, type DeskItem, type ShownRoute } from '../world'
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
  /** null: the form asks for none, or it was emptied. */
  amount?: number | null
  fields?: Partial<Record<FieldKey, string>>
}
export interface Decisions {
  approve: (item: DeskItem) => Promise<boolean>
  sendBack: (item: DeskItem, reason: string) => Promise<boolean>
  handOver: (route: ShownRoute, from: Person, to: Person, reason: string) => Promise<boolean>
  file: (item: DeskItem, filing: Filing, path: string) => Promise<boolean>
  /** A second scan, or something that is not ours. */
  discard: (item: DeskItem) => Promise<boolean>
}

/**
 * `undone` hears which document came back, `decided` which one left. `place`: what stands on the screen to say a refusal of
 * this document, undefined when nothing does. Only the one that was there with the answer says it: another one, opened since,
 * knows nothing of it.
 */
export function useDecisions({ decided, undone, place }: { decided: (id: Id) => void; undone: (id: Id) => void; place: (id: Id) => unknown }): Decisions {
  const { t } = useI18n()
  const router = useRouter()
  let here = true
  onScopeDispose(() => { here = false })
  const words = useWords()
  const { run } = useCommand()
  async function decide<Parameters extends object, Body>({ id, title }: { id: Id; title: string }, command: Omit<Command<Parameters, Body>, 'undone' | 'back' | 'onFailure'>): Promise<boolean> {
    const before = place(id)
    try {
      const done = await run({ ...command, undone: t('documents.desk.again', { title }), onFailure: 'throw', back: () => undone(id) })
      if (done) decided(id)
      return done
    } catch (failure) {
      if (here && before !== undefined && place(id) === before) throw failure
      // The person has gone on and believes it done: it has to be heard where they are now, with the way back to it.
      toast({ message: t('documents.desk.notDone', { title }), detail: errorText(failure, t), variant: 'danger', action: { label: t('documents.desk.show'), run: () => void router.push({ name: 'desk', query: { doc: id } }) } })
      return false
    }
  }
  return {
    approve(item) {
      const { id, title } = item.document
      const { steps } = item.route!
      // The others of the same step first, then the next step.
      const now = steps.find(({ state }) => state === 'now')
      const others = now?.rule === 'all' ? now.people.filter((person) => !now.decisions.some(({ by }) => by === person.id) && words.value.person(person) === person.name) : []
      const next = others.length > 0 ? others : steps.find(({ state }) => state === 'next')?.people ?? []
      return decide(item.document, { text: next.length === 0 ? t('documents.desk.approved', { title }) : t('documents.desk.approvedNext', { title, people: words.value.people(next) }, next.length), call: calls.approveDocument, params: { id }, body: { version: item.document.version } })
    },
    sendBack: (item, reason) => decide(item.document, { text: t('documents.desk.sentBack', { title: item.document.title, person: item.route!.askedByName }), call: calls.sendBackDocument, params: { id: item.document.id }, body: { version: item.document.version, reason } }),
    handOver: ({ document: id, title, version }, from, to, reason) => decide({ id, title }, { text: t('documents.desk.handedOver', { title, person: to.name }), call: calls.handOverStep, params: { id }, body: { version, from: from.id, to: to.id, reason } }),
    file: (item, filing, path) => decide(item.document, { text: t('documents.desk.filed', { path }), link: { text: path, to: folderPlace(filing.folder, {}, item.document.id) }, call: calls.fileDocument, params: { id: item.document.id }, body: filing }),
    discard: (item) => decide(item.document, { text: t(item.document.duplicateOf === null ? 'documents.desk.trashed' : 'documents.desk.discarded', { title: item.document.title }), call: calls.trashDocuments, params: {}, body: { documents: [item.document.id] } }),
  }
}
