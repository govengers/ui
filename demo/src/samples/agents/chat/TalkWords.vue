<script setup lang="ts">
// What a person wrote, with what it is about; the last of one's own can be changed where it stands.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../ui/Icon/Icon.vue'
import type { IconName } from '../../../../../ui/Icon/icons'
import Composer from '../../../../../ui/blocks/Composer/Composer.vue'
import { accepted, useAct } from '../act'
import type { About, Message } from '../model'
import { find } from '../rules/tables'
import { useStore } from '../store'

const props = defineProps<{ message: Message }>()
const editing = defineModel<boolean>('editing', { default: false })
const { t } = useI18n()
const { state } = useStore()
const { act } = useAct()
const text = ref(props.message.text)

const icons: Record<About['kind'], IconName> = { run: 'corner-down-right', source: 'book', document: 'file-text' }
const about = computed(() => props.message.about.map((each) => ({
  ...each, icon: icons[each.kind],
  label: each.passage ?? (each.kind === 'run' ? find(state.value, 'runs', each.id)?.title : each.kind === 'source' ? find(state.value, 'sources', each.id)?.name : find(state.value, 'docs', each.id)?.title) ?? each.id,
})))
async function save(): Promise<void> {
  await accepted(act('editMessage', { message: props.message.id, text: text.value }))
  editing.value = false
}
function cancel(): void {
  text.value = props.message.text
  editing.value = false
}
</script>

<template>
  <Composer v-if="editing" v-model="text" class="edit" editing autofocus action="editMessage" :label="t('agents.chat.edit.label')" :send="save" @cancel="cancel"><template #below><p>{{ t('agents.chat.edit.hint') }}</p></template></Composer>
  <div v-else class="words">
    <ul v-if="about.length > 0" role="list"><li v-for="each in about" :key="each.id"><Icon :name="each.icon" size="sm" /><span :data-passage="each.passage !== undefined || undefined">{{ each.label }}</span></li></ul>
    <p>{{ message.text }}</p>
  </div>
</template>

<style scoped>
.words { display: grid; gap: var(--ui-space-1); }
.words > p { margin: 0; white-space: pre-wrap; }
ul { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; color: var(--ui-ink-2); font-size: var(--ui-text-sm); }
li { display: flex; gap: var(--ui-space-2); }
li > .ui-icon { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); color: var(--ui-muted); }
/* A passage is quoted in two lines at most: it stands on the page beside it. */
li > span { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
[data-passage]::before { content: open-quote; }
[data-passage]::after { content: close-quote; }
.edit { inline-size: 30rem; max-inline-size: 100%; }
.edit p { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
