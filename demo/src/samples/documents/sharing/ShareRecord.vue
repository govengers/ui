<script setup lang="ts">
// One link beside the list: the address itself, what they see through it, and when they did.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import CopyButton from '../../../../../ui/CopyButton/CopyButton.vue'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import Field from '../../../../../ui/Field/Field.vue'
import Input from '../../../../../ui/Input/Input.vue'
import { dayOf } from '../model/time'
import DocumentCell from '../parts/DocumentCell.vue'
import PageButton from '../parts/PageButton.vue'
import { useWords } from '../words'
import type { ShownShare } from '../world'
import { useShareActs } from './useShareActs'

const props = defineProps<{ share: ShownShare }>()
const { t } = useI18n()
const words = useWords()
const acts = useShareActs()
const link = computed(() => acts.addressOf(props.share.token))
const facts = computed((): Description[] => {
  const { title, items, by, byName, at, active, ends, endedOn, password, download, note } = props.share
  const fact = (key: string, value: string, more: Partial<Description> = {}): Description => ({ key, label: t(`documents.sharing.fact.${key}`), value, ...more })
  return [
    ...(items.length === 1 ? [fact('what', title)] : []),
    active ? fact('ends', words.value.day(ends)) : fact('ended', words.value.day(endedOn!)),
    fact('by', t('documents.sharing.byWhen', { person: words.value.person({ id: by, name: byName }), day: words.value.day(dayOf(at)) })),
    password === null ? fact('password', t('documents.sharing.fact.noPassword')) : fact('password', password, { copy: true }),
    fact('download', t(`documents.sharing.fact.${download ? 'yes' : 'no'}`)),
    ...(note ? [fact('note', note)] : []),
  ]
})
/** The last ones, and all of them after a press. */
const few = 5
const all = ref(false)
watch(() => props.share.id, () => { all.value = false })
const visits = computed(() => [...props.share.visits].reverse().slice(0, all.value ? undefined : few))
const old = computed(() => props.share.outdated)
</script>

<template>
  <div class="share">
    <Field v-if="share.active" :label="t('documents.sharing.fact.link')" :hint="t(`documents.sharing.${share.password === null ? 'unknown' : 'unknownLocked'}`)">
      <div class="link"><Input :model-value="link" name="link" readonly /><CopyButton :value="link" size="md" variant="secondary" icon="link" :label="t('documents.sharing.act.copy')" icon-only /></div>
    </Field>
    <Banner v-if="share.active && old.length > 0" variant="warning" live="off">
      {{ old.length === 1 ? t('documents.sharing.outdated', { shared: old[0]!.shared, current: old[0]!.current }) : t('documents.sharing.outdatedMany', { n: old.length }) }}
      <template #action><Button v-if="old.length === 1" size="sm" variant="ghost" :to="{ name: 'compare', params: { id: old[0]!.id }, query: { from: old[0]!.shared, to: old[0]!.current } }">{{ t('documents.compare.title') }}</Button><Button size="sm" data-action="shareCurrentVersion" @click="acts.shareCurrent(share)">{{ t('documents.sharing.act.current') }}</Button></template>
    </Banner>
    <div v-if="share.items.length === 1" class="top">
      <PageButton :page="share.items[0]!.page" :label="t('documents.sharing.shared')" :to="acts.previewOf(share)" />
      <DescriptionList :items="facts" :columns="1" stacked />
    </div>
    <template v-else>
      <section>
        <h3>{{ share.title }}</h3>
        <p v-if="share.items.length === 0">{{ t('documents.sharing.destroyed') }}</p>
        <ul v-else><li v-for="item in share.items" :key="item.id"><RouterLink :to="acts.previewOf(share, item.id)"><DocumentCell :page="item.page" :title="item.title" /></RouterLink></li></ul>
      </section>
      <DescriptionList :items="facts" :columns="1" />
    </template>
    <section>
      <h3>{{ t('documents.sharing.visits') }}</h3>
      <ol v-if="visits.length > 0"><li v-for="{ at } in visits" :key="at"><time :datetime="at">{{ words.capital(words.since(at)) }}</time></li></ol>
      <p v-else>{{ t('documents.sharing.noVisits') }}</p>
      <Button v-if="share.visits.length > few" size="sm" variant="ghost" :aria-expanded="all" @click="all = !all">{{ all ? t('documents.sharing.fewer') : t('documents.sharing.before', { n: share.visits.length - visits.length }, share.visits.length - visits.length) }}</Button>
    </section>
  </div>
</template>

<style scoped>
.share { display: grid; gap: var(--ui-space-5); }
.link { display: flex; gap: var(--ui-space-2); }
.link > :first-child { flex: 1; min-inline-size: 0; }
h3 { margin: 0 0 var(--ui-space-3); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
ul { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
.top { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); gap: var(--ui-space-4); align-items: start; }
a { display: block; padding-block: var(--ui-space-2); border-radius: var(--ui-radius-control); color: inherit; text-decoration: none; }
@media (hover: hover) { a:hover { text-decoration: underline; } }
p { margin: 0; color: var(--ui-ink-2); }
ol { display: grid; gap: var(--ui-space-1); margin: 0; padding: 0; list-style: none; }
ol + .ui-button { margin-block-start: var(--ui-space-1); margin-inline-start: calc(-1 * var(--ui-space-2)); }
</style>
