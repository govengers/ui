<script setup lang="ts">
// The notice as the guests will get it.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import MarkdownView from '../../../../../../ui/blocks/Markdown/MarkdownView.vue'
import type { Body } from '../../model'
import { find } from '../../rules/tables'
import { useStore } from '../../store'

const props = defineProps<{ body: Extract<Body, { kind: 'send' }> }>()
const { t } = useI18n()
const { state } = useStore()
const text = computed(() => find(state.value, 'docs', props.body.document)?.versions.at(-1)?.markdown ?? '')
</script>

<template>
  <figure><figcaption>{{ t('agents.desk.send.preview') }}</figcaption><div class="page"><MarkdownView :source="text" /></div></figure>
</template>

<style scoped>
figure { margin: 0; }
figcaption { margin-block-end: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.page { max-inline-size: 38rem; padding: var(--ui-space-5) var(--ui-space-6); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); }
</style>
