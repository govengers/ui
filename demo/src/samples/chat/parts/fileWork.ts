// What can be done with a file, the same in the list of files, in the search and over a large picture.
// A view calls it once and draws FileDialogs with the answer.
import { ref, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { MenuItem } from '../../../../../ui/Menu/Menu.vue'
import { useAct } from '../act'
import { removeFile } from '../commands/files'
import { postedIn, replacedBy, revisionOf } from '../derive/files'
import { placeOf } from '../derive/places'
import { addressOf } from '../places'
import { state } from '../state'
import type { FileItem, Id } from '../types'

export interface FileWork {
  /** The file the dialog "Share" is about. */
  sharing: Ref<Id | undefined>
  /** The file that gets a new version. */
  renewing: Ref<Id | undefined>
  goToMessage(file: FileItem): void
  /** Everything but Share and Download, which stand as Buttons. */
  menu(file: FileItem): MenuItem[]
}
export function useFileWork(): FileWork {
  const { t } = useI18n()
  const router = useRouter()
  const { act } = useAct()
  const sharing = ref<Id>()
  const renewing = ref<Id>()

  /** Where it was posted last. */
  function goToMessage(file: FileItem): void {
    const message = postedIn(state, file.id).at(-1)
    if (message !== undefined) void router.push(addressOf(placeOf(message), message.id))
  }
  const menu = (file: FileItem): MenuItem[] => [
    ...(postedIn(state, file.id).length > 0 ? [{ label: t('chat.file.goTo'), icon: 'message-square' as const, run: () => goToMessage(file) }] : []),
    // A name with a revision is a paper people work by; an old one has its next version already.
    ...(revisionOf(file) !== undefined && replacedBy(state, file.id) === undefined ? [{ label: t('chat.version.menu'), icon: 'upload' as const, action: 'addVersion', run: () => { renewing.value = file.id } }] : []),
    ...(file.from === state.me ? [{ label: t('chat.file.remove'), icon: 'trash' as const, danger: true, action: 'removeFile', run: () => void act(t('chat.file.removed', { name: file.name }), () => removeFile({ file: file.id })) }] : []),
  ]
  return { sharing, renewing, goToMessage, menu }
}
