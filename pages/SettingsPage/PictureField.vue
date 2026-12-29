<script lang="ts">
/** The last choice counts, also when an earlier picture arrives after it, or this part of the settings was left and opened again meanwhile. */
let latest = 0
</script>

<script setup lang="ts">
// The picture of a person: chosen, dropped on the old one, or taken away. It shows at once from the
// file itself, and everywhere else in the application as soon as the server has it.
import { onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLivePair } from '@/api/vue'
// In a project: import { calls, uploads } from '@/api/api'
import { calls, uploads } from '@/fake/api'
import Avatar from '../../ui/Avatar/Avatar.vue'
import Button from '../../ui/Button/Button.vue'
import { toast } from '../../ui/Toast/toast'
import { errorText, useSubmit } from '../../ui/submit'

const props = defineProps<{ name: string; src: string | null }>()
const { t } = useI18n()
const pair = useLivePair()
const input = useTemplateRef<HTMLInputElement>('input')
const accept = ['image/png', 'image/jpeg']
const most = 2 * 1024 * 1024

/** The file just chosen, until the server's own address of it is here. */
const shown = ref<string>()
const over = ref(false)
let wanted: File | null = null
const { submit, busy, error } = useSubmit(async (signal) => {
  if (wanted !== null && (!accept.includes(wanted.type) || wanted.size > most)) throw Object.assign(new Error(t('settings.profile.pictureWrong')), { status: 422 })
  const mine = ++latest
  forget()
  if (wanted !== null) shown.value = URL.createObjectURL(wanted)
  try {
    // REPLACE: your upload answers with the address the picture is shown from.
    const avatar = wanted === null ? null : (await pair.value.client.upload(uploads.uploadFile, {}, wanted, { multipart: true, filename: wanted.name })).url
    if (mine === latest) await pair.value.connection.call(calls.updateMe, {}, { avatar })
  } catch (failure) {
    forget()
    // Whoever has gone on to another part does not see that the old one is back; about one that was replaced meanwhile there is nothing to say.
    if (signal.aborted && mine === latest) toast({ message: t('settings.profile.pictureLost'), detail: errorText(failure, t), variant: 'danger' })
    if (waiting === undefined) throw failure
  }
})
/** Dropped while another one is still on its way: it goes next. */
let waiting: File | undefined
async function send(file: File | null | undefined): Promise<void> {
  if (file === undefined) return
  if (busy.value) {
    waiting = file ?? undefined
    // The one on its way is not wanted any more.
    if (waiting) latest++
    return
  }
  wanted = file
  await submit()
  const next = waiting
  waiting = undefined
  if (next) await send(next)
}
function choose(event: Event): void {
  const field = event.target as HTMLInputElement
  void send(field.files?.[0])
  field.value = '' // the same file again is a new choice
}
function drop(event: DragEvent): void {
  over.value = false
  void send(event.dataTransfer?.files[0])
}
function forget(): void {
  if (shown.value) URL.revokeObjectURL(shown.value)
  shown.value = undefined
}
onBeforeUnmount(forget)
</script>

<template>
  <div class="picture" :data-over="over || undefined" @dragover.prevent="over = true" @dragleave="over = false" @drop.prevent="drop">
    <Avatar class="picture__face" :name="name" :src="shown ?? src ?? undefined" size="lg" />
    <div class="picture__ways">
      <Button :loading="busy" data-action="uploadFile" @click="input?.click()">{{ t(src ? 'settings.profile.pictureChange' : 'settings.profile.pictureAdd') }}</Button>
      <Button v-if="src && !busy" variant="ghost" data-action="updateMe" @click="send(null)">{{ t('ui.remove') }}</Button>
    </div>
    <input ref="input" type="file" name="avatar" hidden :accept="accept.join(',')" @change="choose">
    <p v-if="error" class="picture__error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.picture { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-3) var(--ui-space-4); }
.picture__face { border-radius: var(--ui-radius-pill); outline: 2px solid transparent; outline-offset: 2px; transition: outline-color var(--ui-duration-fast) var(--ui-ease); }
.picture[data-over] .picture__face { outline-color: var(--ui-accent); }
.picture__ways { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.picture__error { flex-basis: 100%; color: var(--ui-danger); font-size: var(--ui-text-sm); }
</style>
