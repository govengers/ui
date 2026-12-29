<script setup lang="ts">
// What was counted without a connection, and what the plan did not take: nothing a person counted is
// lost without a word.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Badge from '../../../../../ui/Badge/Badge.vue'
import Button from '../../../../../ui/Button/Button.vue'
import { formatNumber } from '../../../../../ui/format'
import type { Op } from '../data/model'
import { useOutbox } from '../outbox'
import { useWords } from '../words'

const props = defineProps<{ order: string; /** The step beside which it stands: what was counted at another one says so. */ op?: Op | undefined }>()
const { t, locale } = useI18n()
const words = useWords()
const outbox = useOutbox()
const kept = computed(() => outbox.of('reportPieces', props.order))
/** The first that is still to arrive. */
const open = computed(() => kept.value.find((each) => each.refused === undefined))
const n = (value: number): string => formatNumber(value, locale.value)
</script>

<template>
  <section v-if="kept.length > 0" class="unsent" :aria-label="t('erp.production.at.unsent')">
    <ul>
      <li v-for="each in kept" :key="each.key">
        <span class="what">{{ each.body.op === op ? '' : `${t(`erp.op.${each.body.op}`)}: ` }}{{ t('erp.production.at.unsentOne', { good: n(each.body.good), scrap: n(each.body.scrap), time: words.time(each.at) }, each.body.scrap) }}</span>
        <template v-if="each.refused === undefined">
          <Badge variant="warning">{{ t('erp.production.at.unsent') }}</Badge>
          <!-- What may have arrived is sent again and never taken back: nobody would know whether it counts. -->
          <Button v-if="each.out" size="sm" @click="outbox.again(each.key)">{{ t('erp.production.at.sendNow') }}</Button><Button v-else size="sm" variant="ghost" @click="outbox.drop(each.key)">{{ t('erp.production.at.takeBack') }}</Button>
        </template>
        <template v-else>
          <span class="why" role="alert">{{ t('erp.production.at.refusedText', { reason: each.refused }) }}</span>
          <Button size="sm" @click="outbox.again(each.key)">{{ t('erp.production.at.again2') }}</Button><Button size="sm" variant="ghost" @click="outbox.drop(each.key)">{{ t('erp.production.at.drop') }}</Button>
        </template>
      </li>
    </ul>
    <p v-if="open">{{ t(open.out ? 'erp.production.at.unsentOut' : 'erp.production.at.unsentText') }}</p>
  </section>
</template>

<style scoped>
.unsent { display: grid; gap: var(--ui-space-2); }
ul { display: grid; gap: var(--ui-space-2); margin: 0; padding: 0; list-style: none; }
li { display: flex; flex-wrap: wrap; gap: var(--ui-space-2) var(--ui-space-3); align-items: center; }
.what { font-weight: var(--ui-weight-medium); }
.why { flex: 1 1 14rem; color: var(--ui-danger); }
p { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
</style>
