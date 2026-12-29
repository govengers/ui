// What can be done with a document from its header, in the order of how often it is: the first ones
// stand as buttons, what has no room goes into the menu. What cannot be done says why.
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PageAction } from '../../../../../ui/PageHeader/PageHeader.vue'
import { me } from '../model/people'
import { useCommand } from '../useCommand'
import { useWords } from '../words'
import { calls, type DocumentData, type ShownVersion } from '../world'

export type DocumentDialog = 'ask' | 'sendBack' | 'handOver' | 'newVersion' | 'share' | 'rename'
export interface DocumentActions {
  list: ComputedRef<PageAction[]>
  /** The dialog that is open. */
  open: Ref<DocumentDialog | undefined>
  /** Says which version it is about while another one is on the screen. */
  approveLabel: ComputedRef<string>
  /** The number of the version on the screen, when it is not the current one: that one is shared, not another. */
  older: ComputedRef<number | undefined>
  restore(): Promise<boolean>
}

/** `approve` answers the question that waits; `deciding`: its call runs. `asked`: it is for this person to answer, now. `apart`: the answers stand in a bar of their own. */
export function useActions(data: () => DocumentData | undefined, version: () => ShownVersion | undefined, { approve, deciding, asked, apart }: { approve: () => void; deciding: () => boolean; asked: () => boolean; apart: () => boolean }): DocumentActions {
  const { t } = useI18n()
  const words = useWords()
  const { run } = useCommand()
  const open = ref<DocumentDialog>()
  const text = (key: string, named: Record<string, unknown> = {}): string => t(`documents.document.${key}`, named)
  const dialog = (name: DocumentDialog) => (): void => { open.value = name }

  /** The number of the version on the screen, when it is not the current one. */
  const older = computed(() => { const shown = version()?.number; return shown === data()?.document.version ? undefined : shown })
  /** Why it cannot go to the trash. */
  const stays = computed(() => {
    const why = data()?.document.kept ?? null
    if (why === null) return undefined
    return text(`stays.${why.reason}`, why.reason === 'kept' ? { day: words.value.day(why.until) } : why.reason === 'hold' ? { text: why.text } : {})
  })
  function download(): void {
    const { file } = version()!
    Object.assign(document.createElement('a'), { href: file!.url, download: file!.name }).click()
  }
  const approveLabel = computed(() => (older.value === undefined ? t('documents.desk.approveAction') : t('documents.desk.approveVersion', { n: data()?.document.version })))
  const list = computed((): PageAction[] => {
    const known = data()
    if (known === undefined || known.document.trashedAt !== null) return []
    const { id, title, type, state, owner } = known.document
    /** Written by the archive as the proof of a destruction: it is read, shared and printed, and stays what it is. */
    const proof = type === 'record'
    const onDesk = state === 'incoming' || state === 'reading'
    const ask = { label: t('documents.approvals.ask'), primary: true, action: 'askForApproval', run: dialog('ask') }
    /** What comes next for whoever wrote it. What was sent back needs another version first. */
    const ownDraft = state === 'draft' && owner === me
    const decide: PageAction[] = !asked() || apart() ? [] : [
      { label: approveLabel.value, primary: true, action: 'approveDocument', loading: deciding(), run: approve },
      { label: t('documents.desk.sendBack'), disabled: deciding(), run: dialog('sendBack') },
    ]
    return [
      ...decide,
      ...(ownDraft ? [ask] : []),
      ...(onDesk ? [{ label: text('actions.file'), primary: true, to: { name: 'desk', query: { doc: id } } }] : []),
      // Whoever is asked has two answers, and nothing stands between them: the rest can wait in the menu.
      ...(proof ? [] : [{ label: text('actions.newVersion'), icon: 'upload' as const, action: 'uploadVersion', folded: known.task !== null, run: dialog('newVersion') }]),
      ...(onDesk ? [] : [{ label: older.value === undefined ? text('actions.share') : text('actions.shareVersion', { n: older.value }), icon: 'link' as const, action: 'createShareLink', folded: known.task !== null, run: dialog('share') }]),
      version()?.file ? { label: text('actions.download'), icon: 'download', folded: true, run: download } : { label: text('actions.print'), icon: 'printer', folded: true, run: () => window.print() },
      ...(!asked() ? [] : [{ label: t('documents.approvals.handOver'), icon: 'send' as const, folded: true, action: 'handOverStep', disabled: deciding(), run: dialog('handOver') }]),
      ...(ownDraft || onDesk || proof || state === 'inApproval' ? [] : [{ ...ask, primary: false, icon: 'list-checks' as const, folded: true }]),
      ...(proof || state === 'inApproval' ? [] : [{ label: text('actions.rename'), icon: 'pencil' as const, folded: true, action: 'updateDocument', run: dialog('rename') }]),
      {
        label: text('actions.trash'), icon: 'trash', danger: true, action: 'trashDocuments', disabled: stays.value !== undefined, hint: stays.value,
        run: () => void run({ text: text('trashDone', { title }), call: calls.trashDocuments, params: {}, body: { documents: [id] } }),
      },
    ]
  })
  return {
    list, open, approveLabel, older,
    restore() {
      const { id, title, path } = data()!.document
      return run({ text: text('restored', { title, path: path || text('desk') }), call: calls.restoreDocuments, params: {}, body: { documents: [id] } })
    },
  }
}
