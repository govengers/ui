<script setup lang="ts">
// A search gets a name, and whoever saves it says whether to hear of new documents that fit. The same
// again to change both.
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { useSubmit } from '../../../../../ui/submit'
import Switch from '../../../../../ui/Switch/Switch.vue'
import type { SavedSearch } from '../model/types'
import { useCommand } from '../useCommand'
import { calls } from '../world'

const props = defineProps<{ /** A new one: what it asks for, and a name to begin with. Or a saved one. */ search: Pick<SavedSearch, 'name' | 'query' | 'where'> & Partial<SavedSearch> & { /** Words and filters as a sentence, where the name does not say it all. */ asks?: string } }>()
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const { run } = useCommand()

const [name, notify] = [ref(''), ref(false)]
const { form, busy, error, errors, clear } = useSubmit(async () => {
  const { id, query, where } = props.search
  const text = name.value.trim()
  const done = id === undefined
    ? await run({ text: t('documents.search.savedAs', { name: text }), call: calls.saveSearch, params: {}, body: { name: text, query, where, notify: notify.value }, onFailure: 'throw' })
    : await run({ text: text === props.search.name ? t(notify.value ? 'documents.search.telling' : 'documents.search.silent', { name: text }) : t('documents.search.renamed', { name: props.search.name, to: text }), call: calls.updateSearch, params: { id }, body: { name: text, notify: notify.value }, onFailure: 'throw' })
  if (done) open.value = false
})
watch(open, (now) => {
  if (!now) return
  name.value = props.search.name
  notify.value = props.search.notify ?? false
  clear()
}, { immediate: true })
</script>

<template>
  <Dialog v-model="open" :title="t(search.id === undefined ? 'documents.search.saveTitle' : 'documents.search.rename')" :description="search.asks" :form="form" :busy="busy" :error="error" size="sm">
    <div class="fields">
      <Field :label="t('documents.search.name')" :error="errors['name']" required><Input v-model="name" name="name" autocomplete="off" @focus="($event.target as HTMLInputElement).select()" /></Field>
      <Switch v-model="notify" name="notify" :label="t('documents.search.tell')" :description="t('documents.search.tellHint')" />
    </div>
    <template #actions="{ close }">
      <Button @click="close">{{ t('documents.search.cancel') }}</Button>
      <Button type="submit" variant="primary" :data-action="search.id === undefined ? 'saveSearch' : 'updateSearch'" :loading="busy">{{ t('documents.search.keep') }}</Button>
    </template>
  </Dialog>
</template>

<style scoped>
.fields { display: grid; gap: var(--ui-space-4); }
</style>
