<script setup lang="ts">
// One file beside its list: what it shows, what can be done with it, who sent it when, where it was
// posted, and which version counts. Over a large picture the same without the picture.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import Banner from '../../../../../ui/Banner/Banner.vue'
import Button from '../../../../../ui/Button/Button.vue'
import DescriptionList, { type Description } from '../../../../../ui/DescriptionList/DescriptionList.vue'
import Icon from '../../../../../ui/Icon/Icon.vue'
import Menu from '../../../../../ui/Menu/Menu.vue'
import { olderThan, postedIn, revisionOf, validOf } from '../derive/files'
import { placeOf } from '../derive/places'
import { canShow, drawnOf, hrefOf } from '../pictures'
import { addressOf } from '../places'
import { state } from '../state'
import type { FileItem, Id } from '../types'
import { useWords } from '../words'
import FilePicture from './FilePicture.vue'
import PlaceSign from './PlaceSign.vue'
import type { FileWork } from './fileWork'

const props = defineProps<{ file: FileItem; work: FileWork; /** It stands over the page already, large. */ bare?: boolean }>()
const emit = defineEmits<{ large: [file: Id]; /** Another version of it. */ show: [file: Id] }>()
const { t } = useI18n()
const words = useWords()

const valid = computed(() => validOf(state, props.file))
const old = computed(() => valid.value.id !== props.file.id)
const versions = computed(() => [valid.value, ...olderThan(state, valid.value)])
const posted = computed(() => postedIn(state, props.file.id))
const href = computed(() => hrefOf(props.file))
const more = computed(() => props.work.menu(props.file))
const facts = computed((): Description[] => {
  const pages = drawnOf(props.file.id)?.pages ?? 0
  return [
    { key: 'from', label: t('chat.file.from'), value: words.who(props.file.from) },
    { key: 'at', label: t('chat.file.at'), value: words.begin(words.at(props.file.at)) },
    { key: 'size', label: t('chat.file.size'), value: words.size(props.file) },
    ...(pages > 1 ? [{ key: 'pages', label: t('chat.file.pages'), value: pages }] : []),
  ]
})
</script>

<template>
  <div class="file" :data-file="file.id">
    <template v-if="!bare">
      <button v-if="canShow(file.id)" type="button" class="look" :aria-label="t('chat.file.open', { name: file.name })" :data-lightbox="file.id" @click="emit('large', file.id)"><FilePicture :file="file" /></button>
      <FilePicture v-else class="look" :file="file" />
    </template>
    <Banner v-if="old" variant="warning" live="off" :title="t('chat.file.replaced', { revision: revisionOf(valid) ?? '' })">
      {{ t('chat.share.old', { name: words.who(valid.from), when: words.at(valid.at) }) }}
      <template #action><Button size="sm" @click="emit('show', valid.id)">{{ t('chat.file.showValid', { revision: revisionOf(valid) ?? '' }) }}</Button></template>
    </Banner>
    <div class="acts">
      <Button :variant="old || bare ? 'secondary' : 'primary'" data-action="shareFile" @click="work.sharing.value = file.id"><template #icon><Icon name="send" /></template>{{ t('chat.share.act') }}</Button>
      <Button v-if="href && !bare" :href="href" :download="file.name"><template #icon><Icon name="download" /></template>{{ t('ui.download') }}</Button>
      <Menu v-if="more.length > 0" :items="more" :label="t('chat.file.more', { name: file.name })" />
    </div>
    <section v-if="versions.length > 1">
      <h3>{{ t('chat.file.versions') }}</h3>
      <ul>
        <li v-for="version in versions" :key="version.id">
          <button type="button" :aria-current="version.id === file.id || undefined" @click="emit('show', version.id)"><Icon :name="version.id === valid.id ? 'check' : 'rotate-ccw-clock'" size="sm" /><span class="name">{{ t('chat.file.revision', { revision: revisionOf(version) ?? version.name }) }}<template v-if="version.id === valid.id">, {{ t('chat.search.valid') }}</template></span><time :datetime="version.at">{{ words.when(version.at) }}</time></button>
        </li>
      </ul>
    </section>
    <p v-if="file.shows && bare" class="shows">{{ file.shows }}</p>
    <DescriptionList :items="facts" stacked />
    <section v-if="posted.length > 0">
      <h3>{{ t('chat.file.posted') }}</h3>
      <ul>
        <li v-for="message in posted" :key="message.id">
          <RouterLink :to="addressOf(placeOf(message), message.id)"><PlaceSign :place="placeOf(message)" /><span class="name">{{ message.thread === undefined ? words.named(message.in) : words.titleOf(placeOf(message)) }}</span><time :datetime="message.at" :data-state="message.state">{{ message.state === 'failed' ? t('chat.file.unsent') : message.state === undefined ? words.when(message.at) : t('chat.file.unsentYet') }}</time></RouterLink>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.file { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-5); font-size: var(--ui-text-sm); }
/* Of an upright page the upper part is enough to know it by: who sent it when stands below without scrolling. */
.look { display: block; width: 100%; max-height: 22rem; padding: 0; overflow: hidden; border: 0; border-radius: var(--ui-radius-control); background: var(--ui-sunk); }
button.look { cursor: zoom-in; }
button.look:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 2px; }
.acts { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2); }
.shows { margin: 0; }
h3 { margin: 0 0 var(--ui-space-1); font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); }
ul { margin: 0; padding: 0; list-style: none; }
li > * { display: flex; align-items: center; gap: var(--ui-space-2); box-sizing: border-box; width: calc(100% + 2 * var(--ui-space-2)); min-height: var(--ui-control-h-sm); margin-inline: calc(-1 * var(--ui-space-2)); padding: var(--ui-space-1) var(--ui-space-2); border: 0; border-radius: var(--ui-radius-control); background: none; color: var(--ui-ink); font: inherit; text-align: start; text-decoration: none; cursor: pointer; }
li :deep(.ui-icon) { flex: none; color: var(--ui-muted); }
.name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
li [aria-current] .name { font-weight: var(--ui-weight-semibold); }
time { flex: none; color: var(--ui-muted); font-variant-numeric: tabular-nums; }
time[data-state="failed"] { color: var(--ui-danger); }
@media (hover: hover) { li > *:hover { background: var(--ui-surface-2); } }
@media (pointer: coarse) { li > * { min-height: 2.75rem; } }
</style>
