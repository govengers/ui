<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useShortcuts } from '../shortcuts'
import ShortcutSheet from './ShortcutSheet.vue'

const { t } = useI18n()
const last = ref('')
const does = (what: string) => () => { last.value = what }
useShortcuts('Messages', [
  { keys: ['j', 'arrowdown'], label: 'Next conversation', run: does('Next conversation') },
  { keys: ['k', 'arrowup'], label: 'Previous conversation', run: does('Previous conversation') },
  { keys: 'r', label: 'Reply', run: does('Reply') },
  { keys: 'e', label: 'Mark as done', run: does('Mark as done') },
  { keys: 'l', label: 'Later', run: does('Later') },
])
useShortcuts('While writing', [
  { keys: 'mod+enter', label: 'Send', run: does('Send'), inFields: true },
  { keys: 'mod+shift+enter', label: 'Send and mark as done', run: does('Send and mark as done'), inFields: true },
])
useShortcuts('Go to', [
  { keys: 'g i', label: 'Inbox', run: does('Inbox') },
  { keys: 'g f', label: 'Files', run: does('Files') },
  { keys: 'g p', label: 'People', run: does('People') },
])
useShortcuts(() => t('ui.shortcutsEverywhere'), [
  { keys: 'mod+k', label: 'Search', run: does('Search'), inFields: true },
  { keys: ['mod+shift+z', 'ctrl+y'], label: 'Redo', run: does('Redo') },
])
// The list stands here already: its keys, which would open it, say only what they are. Closed, it takes them itself.
useShortcuts(() => t('ui.shortcutsEverywhere'), [{ keys: ['?', 'mod+/'], label: t('ui.shortcutsShow'), run: does(t('ui.shortcutsShow')) }], { listed: false })
const open = ref(false)
</script>

<template>
  <section>
    <h2>The keys of a page for messages</h2>
    <ShortcutSheet v-model="open" inline />
    <p role="status" class="last">{{ last ? `The last key: ${last}` : 'Press one of these keys.' }}</p>
  </section>
</template>

<style scoped>
.last { margin-block-start: var(--ui-space-4); color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
