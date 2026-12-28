// Files from this computer into a folder, or onto the desk without one: chosen in the browser's own way or
// let go anywhere on the page (DropOverlay). How far each one is, and why it was not taken: UploadRows.
import { computed, type ComputedRef } from 'vue'
import type { Entry } from '../../../../../ui/blocks/FileUpload/uploads'
import { useUploads, type Uploads } from '../../../../../ui/blocks/FileUpload/useUploads'
import type { Id } from '../model/types'
import { uploads as targets } from '../world'
import { acceptedTypes, largestFile } from '../world/calls/post'

export const takes = { accept: acceptedTypes, maxSize: largestFile }

export interface Files {
  uploads: Uploads
  /** Those on their way, and those that were not taken. */
  coming: ComputedRef<Entry[]>
  pick(): void
}
export function useFiles(folder: () => Id | undefined, done: (made: { id: Id; title: string }) => void): Files {
  const uploads = useUploads(() => {
    const into = folder()
    return { upload: targets.uploadDocument, params: into === undefined ? {} : { folder: into }, ...takes, done: (answer) => done(answer as { id: Id; title: string }) }
  })
  return {
    uploads,
    coming: computed(() => uploads.entries.value.filter(({ status }) => status !== 'ready')),
    pick() {
      const input = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: acceptedTypes.join(',') })
      input.addEventListener('change', () => uploads.add(input.files ?? []))
      input.click()
    },
  }
}
