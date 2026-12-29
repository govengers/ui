<script setup lang="ts">
// CustomerPicture: the photograph of their place, as a field of the form: chosen here, sent with the others by its Save.
import { computed, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLivePair } from '@/api/vue'
// In a project: import { uploads } from '@/api/api'
import { uploads } from '@/fake/api'
import Button from '../../ui/Button/Button.vue'
import Field from '../../ui/Field/Field.vue'
import { useSubmit } from '../../ui/submit'

const props = defineProps<{ /** What the server says about it. */ error?: string | undefined }>()
/** Its address; null for none. */
const picture = defineModel<string | null>({ required: true })
const { t } = useI18n({ useScope: 'global' })
const pair = useLivePair()
const input = useTemplateRef<HTMLInputElement>('input')
const accept = ['image/jpeg', 'image/png']
const most = 5 * 1024 * 1024

let file: File | undefined
const { submit, busy, error: refused } = useSubmit(async (signal) => {
  if (!file || !accept.includes(file.type) || file.size > most) throw Object.assign(new Error(t('customers.detail.details.pictureWrong')), { status: 422 })
  // REPLACE: your upload answers with the address the picture is shown from.
  const { url } = await pair.value.client.upload(uploads.uploadFile, {}, file, { multipart: true, filename: file.name })
  if (!signal.aborted) picture.value = url
})
const wrong = computed(() => props.error ?? refused.value)
function choose(event: Event): void {
  const field = event.target as HTMLInputElement
  file = field.files?.[0]
  field.value = '' // the same file again is a new choice
  if (file) void submit()
}
</script>

<template>
  <Field :label="t('customers.detail.details.picture')" :error="wrong" group>
    <div class="picture">
      <img v-if="picture" :src="picture" alt="">
      <Button :size="picture ? 'sm' : 'md'" :loading="busy" data-action="uploadFile" @click="input?.click()">{{ t(picture ? 'customers.detail.details.pictureChange' : 'customers.detail.details.pictureAdd') }}</Button>
      <Button v-if="picture && !busy" size="sm" variant="ghost" @click="picture = null">{{ t('ui.remove') }}</Button>
      <input ref="input" type="file" name="picture" hidden :accept="accept.join(',')" @change="choose">
    </div>
  </Field>
</template>

<style scoped>
.picture { display: grid; grid-template-columns: auto minmax(0, 1fr); justify-items: start; align-items: center; gap: 0 var(--ui-space-3); }
.picture > img { grid-row: span 2; width: 6.5rem; aspect-ratio: 16 / 10; border-radius: var(--ui-radius-control); object-fit: cover; }
</style>
