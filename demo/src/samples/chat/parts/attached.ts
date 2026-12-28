// Files on their way into a message: a chip each over the text, taken in one by one, and the reason on
// the chip of one that is refused.
import { ref, watch } from 'vue'
import type { ComposerChip } from '../../../../../ui/blocks/Composer/composer'
import { errorText } from '../../../../../ui/submit'
import { formatBytes } from '../../../../../ui/format'
import { useI18n } from 'vue-i18n'
import { useAct } from '../act'
import { uploadFile } from '../commands/files'
import { fileIcons } from '../marks'
import { keepFile, pictureOf } from '../pictures'
import { state } from '../state'
import type { Id } from '../types'

export function useAttached(place: () => Id) {
  const { t, locale } = useI18n()
  const { ask } = useAct()
  const chips = ref<readonly ComposerChip[]>([])
  watch(place, () => { chips.value = [] })
  const put = (id: string, next: Partial<ComposerChip>): void => { chips.value = chips.value.map((chip) => (chip.id === id ? { ...chip, ...next } : chip)) }

  let count = 0
  /** What came of a chip: it stays the same one while its file is taken in. */
  const files = new Map<string, Id>()
  /** The files of these chips; one that was refused or is still on its way has none. */
  const filesOf = (of: readonly ComposerChip[]): Id[] => of.flatMap(({ id }) => files.get(id) ?? [])
  async function take(picked: readonly File[]): Promise<void> {
    await Promise.all(picked.map(async (file) => {
      const id = `file-${++count}`
      chips.value = [...chips.value, { id, label: file.name, hint: formatBytes(file.size, locale.value), icon: 'file', progress: 0 }]
      try {
        const taken = await ask(() => uploadFile({ name: file.name, bytes: file.size }))
        const item = state.files[taken.id]!
        keepFile(item.id, file)
        files.set(id, item.id)
        put(id, { icon: fileIcons[item.kind], preview: pictureOf(item.id), progress: undefined })
      } catch (refused) {
        put(id, { progress: undefined, error: errorText(refused, t) })
      }
    }))
  }
  return { chips, take, filesOf }
}
