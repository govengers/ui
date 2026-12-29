<script setup lang="ts">
// The scan that cannot be read, as it arrived: the page breaks off under the weight.
import { useI18n } from 'vue-i18n'
import type { Body } from '../../model'

defineProps<{ body: Extract<Body, { kind: 'scan' }> }>()
const { t } = useI18n()
</script>

<template>
  <figure>
    <figcaption>{{ t('agents.desk.scan.page') }}</figcaption>
    <div class="page">
      <header><strong>{{ t('agents.desk.scan.form') }}</strong><span>7 / 12</span></header>
      <dl>
        <div><dt>{{ t('agents.desk.scan.trailer') }}</dt><dd>{{ body.trailer }}</dd></div>
        <div><dt>{{ t('agents.desk.scan.haulier') }}</dt><dd>{{ body.haulier }}</dd></div>
        <div><dt>{{ t('agents.desk.scan.sailing') }}</dt><dd>13:20, Tarnholm</dd></div>
        <div><dt>{{ t('agents.desk.scan.weight') }}</dt><dd>11,420 kg</dd></div>
        <div class="cut"><dt>{{ t('agents.desk.scan.contents') }}</dt><dd>Garden furniture, 38 cartons</dd></div>
      </dl>
    </div>
    <p>{{ t('agents.desk.scan.cut') }}</p>
  </figure>
</template>

<style scoped>
figure { margin: 0; }
figcaption, p { color: var(--ui-muted); font-size: var(--ui-text-sm); }
figcaption { margin-block-end: var(--ui-space-2); }
p { margin: var(--ui-space-2) 0 0; }
.page { max-inline-size: 30rem; background: var(--ui-paper); color: var(--ui-on-paper); border: var(--ui-border-width) solid var(--ui-paper-line); border-block-end: 0; overflow: hidden; }
header { display: flex; justify-content: space-between; padding: var(--ui-space-5) var(--ui-space-6) var(--ui-space-3); }
header strong { font-size: var(--ui-text-lg); }
dl { margin: 0; font-family: var(--ui-font-mono); font-size: var(--ui-text-sm); }
dl > div { display: grid; grid-template-columns: 9rem minmax(0, 1fr); padding: var(--ui-space-2) var(--ui-space-6); border-block-start: var(--ui-border-width) solid var(--ui-paper-line); }
dd { margin: 0; }
/* The scanner stopped in the middle of this line. */
.cut { block-size: 1.05rem; padding-block-end: 0; overflow: hidden; }
</style>
