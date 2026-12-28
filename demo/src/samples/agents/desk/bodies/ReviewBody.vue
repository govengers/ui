<script setup lang="ts">
// A change somebody has to approve: what was wrong in one sentence, what was checked, and every file
// with its text before and after.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import type { Body } from '../../model'
import { changeOf } from '../../rules/lines'

const props = defineProps<{ body: Extract<Body, { kind: 'review' }> }>()
const { t } = useI18n()
const files = computed(() => props.body.files.map((file) => ({ ...file, ...changeOf(file) })))
</script>

<template>
  <div class="review">
    <section><h3>{{ t('agents.desk.review.cause') }}</h3><p>{{ body.cause }}</p><p class="checks"><Icon name="check" size="sm" />{{ body.checks }}</p></section>
    <section>
      <h3>{{ t('agents.desk.review.files', { n: files.length }, files.length) }}</h3>
      <details v-for="(file, place) in files" :key="file.name" :open="place === 0">
        <summary><Icon name="chevron-right" size="sm" /><span class="name">{{ file.name }}</span><span class="added" :aria-label="t('agents.desk.review.added', { n: file.added })">+{{ file.added }}</span><span class="removed" :aria-label="t('agents.desk.review.removed', { n: file.removed })">-{{ file.removed }}</span></summary>
        <div class="texts"><figure><figcaption>{{ t('agents.desk.review.before') }}</figcaption><pre tabindex="0">{{ file.before }}</pre></figure><figure><figcaption>{{ t('agents.desk.review.after') }}</figcaption><pre tabindex="0">{{ file.after }}</pre></figure></div>
      </details>
    </section>
  </div>
</template>

<style scoped>
.review { display: grid; gap: var(--ui-space-6); }
h3 { margin: 0 0 var(--ui-space-2); font-size: var(--ui-text-md); font-weight: var(--ui-weight-semibold); }
p { margin: 0; max-inline-size: var(--ui-measure); }
.checks { display: flex; align-items: center; gap: var(--ui-space-1); margin-block-start: var(--ui-space-2); color: var(--ui-success-ink); }
details { border-block-start: var(--ui-border-width) solid var(--ui-divider); }
summary { display: flex; align-items: center; gap: var(--ui-space-3); padding-block: var(--ui-space-2); cursor: pointer; list-style: none; font-family: var(--ui-font-mono); font-size: var(--ui-text-sm); }
details[open] > summary > :first-child { rotate: 90deg; }
.name { flex: 1; min-inline-size: 0; overflow-wrap: anywhere; }
.added { color: var(--ui-success-ink); }
.removed { color: var(--ui-danger); }
.texts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: var(--ui-space-3); padding-block-end: var(--ui-space-4); }
figure { margin: 0; min-inline-size: 0; }
figcaption { color: var(--ui-muted); font-size: var(--ui-text-sm); }
pre { margin: var(--ui-space-1) 0 0; padding: var(--ui-space-3); overflow: auto; background: var(--ui-sunk); border-radius: var(--ui-radius-control); font-size: var(--ui-text-xs); line-height: var(--ui-leading); }
</style>
