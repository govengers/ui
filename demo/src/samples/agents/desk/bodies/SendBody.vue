<script setup lang="ts">
// The notice as the guests will get it: the version somebody asked about, also when there is a newer one.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import MarkdownView from '../../../../../../ui/blocks/Markdown/MarkdownView.vue'
import { useWays } from '../../chat/ways'
import type { Body } from '../../model'
import { find } from '../../rules/tables'
import { useStore } from '../../store'

const props = defineProps<{ body: Extract<Body, { kind: 'send' }>; closed: boolean }>()
const { t } = useI18n()
const { state } = useStore()
const { toDocument } = useWays()
const newest = computed(() => find(state.value, 'docs', props.body.document)?.versions.at(-1)?.n ?? props.body.version)
</script>

<template>
  <figure>
    <figcaption>{{ t(closed ? 'agents.desk.send.asked' : 'agents.desk.send.preview', { n: body.version }) }}</figcaption>
    <p v-if="!closed && newest > body.version" class="newer"><Icon name="circle-exclamation-point" size="sm" /><span>{{ t('agents.desk.send.newer', { n: newest, before: body.version }) }} <RouterLink :to="toDocument(body.document)">{{ t('agents.desk.send.open', { n: newest }) }}</RouterLink></span></p>
    <div class="page"><MarkdownView :source="body.text" /></div>
  </figure>
</template>

<style scoped>
figure { margin: 0; }
figcaption, .newer { margin-block-end: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
.newer { display: flex; gap: var(--ui-space-2); margin-block-start: 0; color: var(--ui-ink); }
.newer > .ui-icon { flex: none; margin-block-start: calc((1lh - var(--ui-icon-sm)) / 2); }
.page { max-inline-size: 38rem; padding: var(--ui-space-5) var(--ui-space-6); border: var(--ui-border-width) solid var(--ui-border); border-radius: var(--ui-radius-card); }
</style>
