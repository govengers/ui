// Files on their way into a message: a chip each over the text, taken in one by one, and the reason on
// the chip of one that is refused. What was taken in belongs to the draft: whoever comes back to a
// conversation finds it there.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ComposerChip } from '../../../../../ui/blocks/Composer/composer'
import { formatBytes } from '../../../../../ui/format'
import { errorText } from '../../../../../ui/submit'
import { useAct } from '../act'
import { uploadFile } from '../commands/files'
import { saveDraft } from '../commands/write'
import { placeId } from '../derive/places'
import { fileIcons } from '../marks'
import { keepFile, pictureOf } from '../pictures'
import { state } from '../state'
import type { Talk } from '../talk'
import type { Id, Place } from '../types'
import { useWords } from '../words'

/** A file that is not taken in yet, or was refused, and the conversation it was picked in. */
interface OnWay { in: Id; chip: ComposerChip }

export function useAttached(talk: Pick<Talk, 'files'>, place: () => Place) {
  const { t, locale } = useI18n()
  const { ask } = useAct()
  const words = useWords()
  const onWay = ref<readonly OnWay[]>([])
  let count = 0
  /** Each file and the chip it had before it was taken in: it stays the same one. */
  const chipIds = new Map<Id, string>()

  const isHere = (each: OnWay): boolean => each.in === placeId(place())
  const taken = computed(() => talk.files.value.flatMap((id): { file: Id; chip: ComposerChip }[] => {
    const file = state.files[id]
    return file === undefined ? [] : [{ file: id, chip: { id: chipIds.get(id) ?? id, label: file.name, hint: words.size(file), icon: fileIcons[file.kind], preview: pictureOf(id) } }]
  }))
  const chips = computed<readonly ComposerChip[]>({
    get: () => [...taken.value.map(({ chip }) => chip), ...onWay.value.filter(isHere).map(({ chip }) => chip)],
    set(next) {
      const stay = new Set(next.map(({ id }) => id))
      onWay.value = onWay.value.filter((each) => !isHere(each) || stay.has(each.chip.id))
      talk.files.value = filesOf(next)
    },
  })
  /** The files of these chips; one that was refused or is still on its way has none. */
  const filesOf = (of: readonly ComposerChip[]): Id[] => of.flatMap(({ id }) => [...chipIds].find(([, chip]) => chip === id)?.[0] ?? (state.files[id] ? id : []))

  /** Those that are being taken in right now. */
  const uploads = new Set<Promise<void>>()
  /** All that go along, once none is on its way any more. Which of them were refused meanwhile their chips say, and `lost`. */
  async function settled(): Promise<{ files: readonly Id[]; lost: string[] }> {
    // Where it was asked for: meanwhile somebody may have gone somewhere else.
    const at = placeId(place())
    const waited = onWay.value.filter((each) => isHere(each) && each.chip.error === undefined).map(({ chip }) => chip.id)
    await Promise.all(uploads)
    return { files: state.drafts[at]?.files ?? [], lost: onWay.value.filter(({ chip }) => chip.error !== undefined && waited.includes(chip.id)).map(({ chip }) => chip.label) }
  }
  function take(picked: readonly File[]): Promise<void> {
    const upload = takeIn(picked).finally(() => uploads.delete(upload))
    uploads.add(upload)
    return upload
  }
  async function takeIn(picked: readonly File[]): Promise<void> {
    const at = place()
    await Promise.all(picked.map(async (file) => {
      const id = `chip-${++count}`
      const put = (next?: Partial<ComposerChip>): void => { onWay.value = onWay.value.flatMap((each) => (each.chip.id !== id ? each : next ? { ...each, chip: { ...each.chip, ...next } } : [])) }
      onWay.value = [...onWay.value, { in: placeId(at), chip: { id, label: file.name, hint: formatBytes(file.size, locale.value), icon: 'file', progress: 0 } }]
      try {
        const { id: item } = await ask(() => uploadFile({ name: file.name, bytes: file.size }))
        // Its chip was taken away in the meantime.
        if (!onWay.value.some(({ chip }) => chip.id === id)) return
        keepFile(item, file)
        chipIds.set(item, id)
        put()
        const draft = state.drafts[placeId(at)]
        saveDraft({ place: at, text: draft?.text ?? '', files: [...(draft?.files ?? []), item] })
      } catch (refused) {
        put({ progress: undefined, error: errorText(refused, t) })
      }
    }))
  }
  return { chips, take, filesOf, settled }
}
