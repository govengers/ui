<script setup lang="ts">
// Chooses one of the files everybody has posted, by what it looks like and what it is called: the plans that count before the rest.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialog from '../../../../../ui/Dialog/Dialog.vue'
import Input from '../../../../../ui/Input/Input.vue'
import ItemList from '../../../../../ui/ItemList/ItemList.vue'
import type { ListItem } from '../../../../../ui/ItemList/items'
import { filesOf, replacedBy } from '../derive/files'
import { searchFiles } from '../derive/search'
import { canShow } from '../pictures'
import { state } from '../state'
import type { FileItem, Id } from '../types'
import { useWords } from '../words'
import FilePicture from './FilePicture.vue'

const open = defineModel<boolean>({ default: false })
defineProps<{ title: string }>()
const emit = defineEmits<{ choose: [file: Id] }>()
const { t } = useI18n()
const words = useWords()
const text = ref('')
watch(open, () => { text.value = '' })

interface Row extends ListItem { file: FileItem }
/** What cannot be seen cannot be shown, and nobody means the old plan. */
const items = computed<Row[]>(() => (text.value.trim() === '' ? filesOf(state) : searchFiles(state, text.value))
  .filter(({ id }) => canShow(id) && replacedBy(state, id) === undefined).map((file) => ({ id: file.id, title: file.name, text: words.fromWhen(file), file })))
function choose({ id }: Row): void {
  open.value = false
  emit('choose', id)
}
</script>

<template>
  <Dialog v-model="open" :title="title" size="sm">
    <div class="pick">
      <Input v-model="text" type="search" name="file" :aria-label="t('chat.huddle.find')" :placeholder="t('chat.huddle.find')" autofocus />
      <ItemList class="files" :label="t('chat.nav.files')" :items="items" :of="text" :follow="false" @open="choose">
        <template #lead="{ item }"><span class="thumb"><FilePicture :file="item.file" fills /></span></template>
        <template #empty>{{ t('chat.huddle.noFile') }}</template>
      </ItemList>
    </div>
  </Dialog>
</template>

<style scoped>
.pick { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: var(--ui-space-3); height: 26rem; max-height: 60dvh; }
.files { min-height: 0; overflow-y: auto; overscroll-behavior: contain; }
.thumb { display: block; width: 2.25rem; height: 1.75rem; overflow: hidden; border-radius: var(--ui-radius-sm); }
</style>
