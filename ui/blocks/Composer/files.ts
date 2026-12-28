// Files for a message: picked, pasted while somebody writes, or dropped on the box.
import { nextTick, type Ref } from 'vue'
import { useFileDrop } from '../../fileDrop'

export function useFiles(box: Ref<HTMLElement | null>, field: Ref<HTMLElement | null>, wanted: () => boolean, give: (files: File[]) => void) {
  function take(files: File[]): void {
    if (files.length === 0) return
    give(files)
    void nextTick(() => field.value?.focus())
  }
  /** Files are held over the box. One that takes none is no place at all: a DropOverlay around it still gets them. */
  const { over } = useFileDrop({ take, zone: () => (wanted() ? box.value : null), paste: () => box.value?.contains(document.activeElement), disabled: () => !wanted() })

  /** From an `<input type="file">`, which is empty again afterwards, so that the same file can be picked twice. */
  function picked(event: Event): void {
    const input = event.target as HTMLInputElement
    take([...input.files ?? []])
    input.value = ''
  }

  return { over, picked }
}
