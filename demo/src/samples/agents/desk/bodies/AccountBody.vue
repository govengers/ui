<script setup lang="ts">
// Another bank account: what is odd about the letter, old and new under each other, digit under digit, and
// the one check that counts, a call to the number that was known before the letter came. The last four of the
// new one stand nowhere until then: read off the screen they would prove nothing.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../../ui/Button/Button.vue'
import Field from '../../../../../../ui/Field/Field.vue'
import Icon from '../../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../../ui/Input/Input.vue'
import type { Body } from '../../model'
import { useWords } from '../../parts/words'
import LookFirst from '../LookFirst.vue'

const props = defineProps<{ body: Extract<Body, { kind: 'account' }>; closed: boolean; pending: ReadonlySet<string>; error?: { text: string; at?: string | undefined } | null }>()
const digits = defineModel<string>('text', { required: true })
defineEmits<{ call: [] }>()
const { name, when } = useWords()
/** What came of the call; until it is over the button turns. */
const heard = computed(() => props.body.call?.said ?? undefined)
const calls = computed(() => props.pending.has('call') || (props.body.call !== undefined && heard.value === undefined))
const { t } = useI18n()
const hidden = (account: string): string => account.replace(/\d(?=(?:\s?\d){0,3}$)/g, '•')
const shown = computed(() => ({ before: props.body.before, after: props.closed ? props.body.after : hidden(props.body.after) }))
/** In groups of four as on the letter, the last four digits marked: those are the ones the supplier reads out. */
const marked = (account: string): { digit: string; last: boolean; gap: boolean }[] => [...account.replace(/\s/g, '')].map((digit, at, all) => ({ digit, last: at >= all.length - 4, gap: at % 4 === 0 && at > 0 }))
const accounts = computed(() => (['before', 'after'] as const).map((which) => ({ which, digits: marked(shown.value[which]), number: which === 'before' || props.closed ? props.body[which] : t('agents.desk.account.hidden', { number: shown.value.after.replace(/[\s•]+$/, '') }) })))
</script>

<template>
  <div class="account">
    <LookFirst v-if="!closed" :title="body.odd.what"><p>{{ body.odd.why }}</p></LookFirst>
    <dl>
      <div v-for="{ which, number, digits: each } in accounts" :key="which">
        <dt>{{ t(`agents.desk.account.${which}`) }}</dt>
        <dd :aria-label="number"><span v-for="({ digit, last, gap }, at) in each" :key="at" :class="{ last, gap }" aria-hidden="true">{{ digit }}</span></dd>
      </div>
      <div v-if="!closed"><dt>{{ t('agents.desk.account.call') }}</dt><dd class="call"><a :href="`tel:${body.onFile.phone.replace(/\s/g, '')}`">{{ t('agents.desk.account.person', body.onFile) }}</a><Button v-if="!heard" size="sm" data-action="callSupplier" :loading="calls" @click="$emit('call')"><template #icon><Icon name="phone" /></template>{{ t('agents.desk.account.callNow') }}</Button></dd></div>
    </dl>
    <!-- Whoever asks for the state of it hears it when the call is over. -->
    <div role="status" class="heard">
      <LookFirst v-if="heard" :title="t('agents.desk.account.notTheirs')"><p>{{ t('agents.desk.account.said', { name: body.onFile.name, text: heard }) }}</p><p class="by">{{ t('agents.desk.account.calledBy', { name: name(body.call!.by), time: when(body.call!.at) }) }}</p></LookFirst>
    </div>
    <Field v-if="!closed && !heard" class="digits" :label="t('agents.desk.account.digits')" :hint="t('agents.desk.account.digitsHint', { year: body.onFile.since })" :error="error?.at === 'digits' ? error.text : undefined">
      <Input v-model="digits" name="digits" inputmode="numeric" maxlength="4" autocomplete="off" />
    </Field>
    <figure>
      <figcaption>{{ t('agents.desk.account.letter') }}</figcaption>
      <blockquote><strong>{{ body.supplier }}</strong><p>{{ body.letter.replace(body.after, shown.after) }}</p></blockquote>
    </figure>
  </div>
</template>

<style scoped>
.account { display: grid; gap: var(--ui-space-6); }
dl { margin: 0; display: grid; gap: var(--ui-space-2); }
dl > div { display: grid; grid-template-columns: 12rem minmax(0, 1fr); gap: var(--ui-space-4); align-items: baseline; }
dt { color: var(--ui-muted); }
dd { margin: 0; font-family: var(--ui-font-figures); }
.gap { margin-inline-start: 1ch; }
.last { font-weight: var(--ui-weight-semibold); color: var(--ui-ink); }
dd:has(.last) { color: var(--ui-ink-2); }
.digits { max-inline-size: 22rem; }
.digits :deep(.ui-input) { max-inline-size: 7rem; font-family: var(--ui-font-figures); }
.call { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2) var(--ui-space-4); }
.heard:empty { display: none; }
.by { color: var(--ui-muted); font-size: var(--ui-text-sm); }
figure, p { margin: 0; }
figcaption { margin-block-end: var(--ui-space-2); color: var(--ui-muted); font-size: var(--ui-text-sm); }
blockquote { margin: 0; padding: var(--ui-space-5) var(--ui-space-6); max-inline-size: 32rem; background: var(--ui-paper); color: var(--ui-on-paper); border: var(--ui-border-width) solid var(--ui-paper-line); font-size: var(--ui-text-sm); line-height: var(--ui-leading); }
blockquote p { margin: var(--ui-space-3) 0 0; }
@container (max-width: 34rem) { dl > div { grid-template-columns: minmax(0, 1fr); gap: 0; } }
</style>
