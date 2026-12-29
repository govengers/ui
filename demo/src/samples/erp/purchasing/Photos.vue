<script setup lang="ts">
// What was photographed at the dock because it came damaged: whoever writes to the supplier needs it.
// Without any there is nothing here.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLiveList } from '@/api/vue'
import Button from '../../../../../ui/Button/Button.vue'
import Card from '../../../../../ui/Card/Card.vue'
import EmptyState from '../../../../../ui/EmptyState/EmptyState.vue'
import FileTile from '../../../../../ui/FileTile/FileTile.vue'
import Lightbox from '../../../../../ui/blocks/Lightbox/Lightbox.vue'
import { live } from '../world'

const props = defineProps<{ order: string }>()
const { t } = useI18n()
const photos = useLiveList(live.photos, { filter: { where: { and: [{ field: 'order', op: 'eq', value: props.order }] } }, limit: 20 })
const items = computed(() => photos.items.value.map(({ id, name, type, size, url }) => ({ id, name, type, size, src: url ?? undefined })))
const shown = ref<string>()
</script>

<template>
  <Card v-if="photos.error.value && items.length === 0" :title="t('erp.buy.photos')"><EmptyState kind="failed" :title="t('erp.buy.photosFailed')"><template #action><Button @click="photos.retry">{{ t('ui.retry') }}</Button></template></EmptyState></Card>
  <Card v-else-if="items.length > 0" :title="t('erp.buy.photos')">
    <div class="photos"><button v-for="photo in items" :key="photo.id" type="button" @click="shown = photo.id"><FileTile shape="tile" :name="photo.name" :type="photo.type" :size="photo.size" :src="photo.src" /></button></div>
    <Lightbox v-model="shown" :items="items" :label="t('erp.buy.photos')" />
  </Card>
</template>

<style scoped>
.photos { display: grid; grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr)); gap: var(--ui-space-3); }
button { min-width: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; }
</style>
