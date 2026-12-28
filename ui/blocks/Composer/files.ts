// Files for a message: picked, pasted or dropped anywhere on the box.
import { nextTick, ref, type Ref } from 'vue'

export function useFiles(box: Ref<HTMLElement | null>, field: Ref<HTMLElement | null>, wanted: () => boolean, give: (files: File[]) => void) {
  /** Files are held over the box. */
  const over = ref(false)

  function take(files: Iterable<File> | undefined | null): boolean {
    const all = [...(files ?? [])]
    if (!wanted() || all.length === 0) return false
    give(all)
    void nextTick(() => field.value?.focus())
    return true
  }

  const on = {
    paste(event: ClipboardEvent): void {
      // A table from a spreadsheet brings its picture along: the text is what was meant.
      if (event.clipboardData?.types.includes('text/plain')) return
      if (take(event.clipboardData?.files)) event.preventDefault()
    },
    dragenter: drag,
    dragover: drag,
    dragleave(event: DragEvent): void {
      if (!box.value?.contains(event.relatedTarget as Node | null)) over.value = false
    },
    drop(event: DragEvent): void {
      over.value = false
      if (!carries(event)) return
      event.preventDefault()
      take(event.dataTransfer?.files)
    },
  }
  function carries(event: DragEvent): boolean {
    return wanted() && (event.dataTransfer?.types ?? []).includes('Files')
  }
  function drag(event: DragEvent): void {
    if (!carries(event)) return
    event.preventDefault()
    over.value = true
  }

  /** From an `<input type="file">`, which is empty again afterwards, so that the same file can be picked twice. */
  function picked(event: Event): void {
    const input = event.target as HTMLInputElement
    take(input.files)
    input.value = ''
  }

  return { over, on, picked }
}
