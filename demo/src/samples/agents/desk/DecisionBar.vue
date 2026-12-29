<script setup lang="ts">
// The end of a request: the yes that says what it does, the ways in between, the no with its reason. It
// stays in sight while the request scrolls. No key says yes, and nothing here is ever "recommended".
import { computed, nextTick, useTemplateRef } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../../../../ui/Button/Button.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Input from '../../../../../ui/Input/Input.vue'
import RadioGroup from '../../../../../ui/RadioGroup/RadioGroup.vue'
import Textarea from '../../../../../ui/Textarea/Textarea.vue'
import type { Request } from '../model'
import { useWords } from '../parts/words'
import { noOf, offersOf, type Offer } from './answers'
import { useDraft, type Draft } from './drafts'

const props = defineProps<{ request: Request; /** The answers that are on their way. */ pending: ReadonlySet<string>; error: { text: string; at?: string | undefined } | null }>()
const emit = defineEmits<{ decide: [answer: string, given: { reason?: string; text?: string }]; mail: []; /** To the booking that has to be decided about first. */ look: [line: string] }>()
const { t } = useI18n()
const { euro } = useWords()

const offers = computed(() => offersOf(props.request, euro))
const no = computed(() => noOf(props.request))
const draft = useDraft(() => props.request.id)
const panel = useTemplateRef<HTMLElement>('panel')
const file = useTemplateRef<HTMLInputElement>('file')

async function show(what: Draft['open']): Promise<void> {
  // Heard on the phone, it is known why.
  const { body } = props.request
  if (what === 'reason' && draft.value.reason === '' && body.kind === 'account' && body.call?.said) draft.value.reason = 'notTheirs'
  draft.value.open = what
  await nextTick()
  panel.value?.querySelector<HTMLElement>('input, textarea')?.focus()
}
function take(offer: Offer): void {
  if (offer.asks === 'mail') emit('mail')
  else if (offer.asks === 'comment') void show('comment')
  else if (offer.asks === 'file') file.value?.click()
  else if (offer.asks === 'line') emit('look', offer.answer)
  else emit('decide', offer.answer, {})
}
/** By its name; one without anything in it is as good as none. */
function give(input: HTMLInputElement): void {
  const chosen = input.files?.[0]
  if (chosen !== undefined) emit('decide', 'upload', { text: chosen.size === 0 ? '' : chosen.name })
  // So that the same one can be chosen again.
  input.value = ''
}
function decline(): void {
  const { reason, own } = draft.value
  emit('decide', 'decline', { reason: reason === 'other' ? own : reason === '' ? '' : t(`agents.desk.reasons.${reason}`) })
}
/** An error that belongs to a field or a line stands there; every other one here, whatever is open. */
const said = computed(() => {
  const { at, text = '' } = props.error ?? {}
  const isHere = at === undefined || ((at === 'reason' || at === 'comment') && draft.value.open !== at)
  return isHere ? text : ''
})
</script>

<template>
  <div class="bar">
    <p v-if="said" class="error" role="alert"><Icon name="circle-exclamation-point" size="sm" />{{ said }}</p>
    <form v-if="draft.open === 'reason' && no" ref="panel" class="panel" novalidate @submit.prevent="decline">
      <Field :label="t('agents.desk.reasons.title')" group :error="error?.at === 'reason' ? error.text : undefined">
        <RadioGroup v-model="draft.reason" class="reasons" name="reason" :options="no.reasons.map((value) => ({ value, label: t(`agents.desk.reasons.${value}`) }))" />
      </Field>
      <Field v-if="draft.reason === 'other'" :label="t('agents.desk.reasons.own')" hide-label><Input v-model="draft.own" name="own" :placeholder="t('agents.desk.reasons.own')" /></Field>
      <div class="buttons">
        <Button type="submit" data-action="decideRequest" :loading="pending.has('decline')">{{ t(`agents.desk.act.${no.label}`) }}</Button>
        <Button variant="ghost" @click="draft.open = null">{{ t('agents.desk.act.cancel') }}</Button>
      </div>
    </form>
    <form v-else-if="draft.open === 'comment'" ref="panel" class="panel" novalidate @submit.prevent="emit('decide', 'changes', { text: draft.comment })">
      <Field :label="t('agents.desk.review.comment')" :error="error?.at === 'comment' ? error.text : undefined"><Textarea v-model="draft.comment" name="comment" :rows="2" /></Field>
      <div class="buttons">
        <Button type="submit" data-action="decideRequest" :loading="pending.has('changes')">{{ t('agents.desk.act.sendBack') }}</Button>
        <Button variant="ghost" @click="draft.open = null">{{ t('agents.desk.act.cancel') }}</Button>
      </div>
    </form>
    <template v-else>
      <div class="buttons">
        <Button
          v-for="(offer, place) in offers" :key="offer.answer" :data-action="offer.asks === 'line' ? undefined : 'decideRequest'" :loading="pending.has(offer.answer)"
          :variant="place > 0 || offer.asks === 'line' ? 'secondary' : offer.danger ? 'danger' : 'primary'" @click="take(offer)"
        >{{ t(`agents.desk.act.${offer.label}`, offer.params ?? {}, offer.n ?? 1) }}</Button>
        <Button v-if="no" data-no :variant="no.leads ? 'primary' : 'secondary'" @click="show('reason')">{{ t(`agents.desk.act.${no.label}`) }}</Button>
      </div>
      <input ref="file" type="file" accept="image/*,application/pdf" hidden @change="give($event.target as HTMLInputElement)">
    </template>
  </div>
</template>

<style scoped>
.bar { flex: 1; min-inline-size: 0; }
.buttons { display: flex; flex-wrap: wrap; gap: var(--ui-space-2); }
.panel { display: grid; gap: var(--ui-space-3); max-inline-size: 40rem; padding-block: var(--ui-space-1); }
.error { margin: 0 0 var(--ui-space-2); display: flex; align-items: center; gap: var(--ui-space-1); color: var(--ui-danger); font-size: var(--ui-text-sm); }
@container (max-width: 34rem) {
  .buttons > * { flex: 1 1 auto; }
  /* Two share a row, and what is decided keeps the rest of the screen; of three the yes has one to itself. */
  .buttons > :first-child:not(:nth-last-child(-n + 2)) { flex-basis: 100%; }
}
</style>
