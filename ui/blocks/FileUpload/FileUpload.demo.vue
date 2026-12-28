<script setup lang="ts">
import { onMounted, ref } from 'vue'
import DropOverlay from './DropOverlay.vue'
import FileUpload from './FileUpload.vue'
import type { UploadRow } from './uploads'
import type { SendOptions } from './useUploads'
import Button from '../../Button/Button.vue'
import Field from '../../Field/Field.vue'
import Icon from '../../Icon/Icon.vue'
import Switch from '../../Switch/Switch.vue'
import Toast from '../../Toast/Toast.vue'
import { provideUndo } from '../../undo'
import { live, uploads } from '@/fake/api'
import { engine } from '@/fake/live'
import { beforePhoto, benchPhoto, offerFile, sillPhoto } from '@/papers/files'

type Uploader = { add(files: Iterable<File>): void }

/** A line that takes `rate` bytes a second, so that there is something to see. Those of the walk lose it half way, each once. */
const lost = new Set<string>()
function sendAt(rate: number) {
  return async (file: File, { signal, onProgress }: SendOptions): Promise<UploadRow> => {
    for (let sent = 0; sent < file.size; sent += rate / 8) {
      onProgress(sent, file.size)
      await new Promise((resolve) => setTimeout(resolve, 125))
      if (signal.aborted) throw signal.reason
      if (file.name.startsWith('walk') && sent > file.size * 0.6 && !lost.has(file.name)) {
        lost.add(file.name)
        throw new TypeError('Failed to fetch')
      }
    }
    onProgress(file.size, file.size)
    await new Promise((resolve) => setTimeout(resolve, 700))
    return { id: `own-${file.name}`, name: file.name, size: file.size }
  }
}
const slow = sendAt(260_000)

// A joiner adds the papers of a visit to the job. What he takes away by mistake comes back from the toast.
provideUndo()
const stored: UploadRow[] = [
  { id: 'offer', name: offerFile.name, size: offerFile.size, createdAt: '2026-11-16T10:12:00Z', url: offerFile.href },
  { id: 'before', name: beforePhoto.name, size: beforePhoto.size, type: 'image/jpeg', thumbnail: beforePhoto.src, createdAt: '2026-11-03T08:40:00Z', url: beforePhoto.href },
]
const there = ref<UploadRow[]>(stored)
const job = ref<Uploader>()
const added = (file: UploadRow): void => { there.value = [file, ...there.value] }
const dropRow = async (id: string): Promise<void> => { there.value = there.value.filter((row) => row.id !== id) }
const bringRow = async (id: string): Promise<void> => { there.value = [...there.value.filter((row) => !stored.includes(row)), ...stored.filter((row) => row.id === id || there.value.includes(row))] }

const blank = (name: string, size: number, type = 'application/pdf'): File => new File([new Uint8Array(size)], name, { type })
/** As large as a phone makes them, so that there is something to wait for. */
async function picture({ href, name }: { href: string; name: string }, size: number): Promise<File> {
  const bytes = await (await fetch(href)).arrayBuffer()
  return new File([bytes, new Uint8Array(Math.max(0, size - bytes.byteLength))], name, { type: 'image/jpeg' })
}
onMounted(async () => {
  job.value?.add([await picture(sillPhoto, 3_187_712), await picture(benchPhoto, 2_402_816), blank('Measurements all windows, second floor and attic, 2026-11-03.pdf', 1_248_128), blank('old-shutters.heic', 1_048_576, 'image/heic')])
})

const list = ref<Uploader>()
const broken = ref<Uploader>()
/** Without a way back it is asked first; what the server deletes goes from every list that shows it. */
async function erase(id: string): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 300))
  engine.step(() => engine.context.remove('files', id))
}
const report = (): void => list.value?.add([new File(['%PDF-1.4 quarterly report'], 'report.pdf', { type: 'application/pdf' })])
onMounted(() => broken.value?.add([blank('walk-through second floor.pdf', 900_000), blank('walk-through attic.pdf', 700_000), blank('minutes of the visit.pdf', 180_000)]))

// A page with a list of its own needs only the overlay.
const leases = ref(false)
const dropped = ref<string[]>([])
</script>

<template>
  <section>
    <h2>Job attachments</h2>
    <div class="narrow">
      <FileUpload
        ref="job"
        name="papers"
        :upload="slow"
        :files="there"
        :remove="dropRow"
        :restore="bringRow"
        :accept="['application/pdf', 'image/jpeg', 'image/png', 'image/webp']"
        :max-size="25 * 1024 * 1024"
        anywhere="Drop to add to job 2214"
        @uploaded="added"
      />
    </div>
  </section>

  <section>
    <h2>In a form</h2>
    <div class="narrow">
      <Field label="Delivery note" hint="A photo of the signed one is enough" required>
        <FileUpload name="deliveryNote" :upload="slow" :accept="['application/pdf', 'image/*']" :max-size="10 * 1024 * 1024" :max-files="3" />
      </Field>
    </div>
  </section>

  <section>
    <h2>Retry failed uploads</h2>
    <div class="narrow"><FileUpload ref="broken" name="walk" :upload="slow" /></div>
  </section>

  <section>
    <h2>Shared files, checked by the server</h2>
    <div class="narrow">
      <FileUpload ref="list" name="files" :upload="uploads.uploadFile" :files="live.files" :remove="erase" :max-size="5 * 1024 * 1024" :max-files="12" />
      <Button class="below" @click="report">Upload report.pdf</Button>
    </div>
  </section>

  <section>
    <h2>Import and export</h2>
    <div class="row">
      <FileUpload name="import" shape="button" label="Import price list" :upload="slow" :accept="['text/csv', '.xlsx']" :max-files="1" />
      <Button>Export<template #icon><Icon name="download" /></template></Button>
    </div>
  </section>

  <section>
    <h2>Uploads turned off</h2>
    <div class="narrow"><FileUpload name="closed" :upload="slow" :accept="['application/pdf']" disabled /></div>
  </section>

  <section>
    <h2>Drop anywhere on the page</h2>
    <div class="anywhere">
      <Switch v-model="leases" label="Take PDFs for Contracts / Leases" />
      <p class="note" role="status">{{ dropped.length > 0 ? `Dropped: ${dropped.join(', ')}` : leases ? 'Drag a PDF from your computer over this window.' : 'While this is off, files dropped on the page go to the job.' }}</p>
    </div>
    <DropOverlay title="Drop to add to Contracts / Leases" :accept="['application/pdf']" :max-size="25 * 1024 * 1024" :disabled="!leases" @files="(files, unread) => (dropped = [...files.map(({ name }) => name), ...unread.map((name) => `${name} (could not be opened)`)])" />
  </section>
  <Toast />
</template>

<style scoped>
.narrow { max-width: 38rem; }
.row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3); }
.anywhere { display: grid; justify-items: start; gap: var(--ui-space-2); }
.below { margin-block-start: var(--ui-space-3); }
.note { color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
</style>
