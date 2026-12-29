<script setup lang="ts">
// Opens what a person may set about the look of the site: a panel under its button, on phones a sheet.
import { computed } from 'vue'
import Popover from '../../../../ui/Popover/Popover.vue'
import Sheet from '../../../../ui/Sheet/Sheet.vue'
import { lookColours } from 'virtual:catalog'
import { look, looks, titleOf } from '../appearance'
import { phone } from '../screen'
import AppearanceForm from './AppearanceForm.vue'
import LookMark from './LookMark.vue'

/** The sheet on a phone; the menu of the bar opens it, too. */
const sheet = defineModel<boolean>({ default: false })
const worn = computed(() => looks.find(({ preset }) => preset === look.value) ?? looks[0]!)
</script>

<template>
  <template v-if="phone">
    <button type="button" class="site-tool" aria-haspopup="dialog" :aria-expanded="sheet" :aria-label="`Appearance, now ${titleOf(look)}`" @click="sheet = true"><span class="picture" :style="{ borderRadius: lookColours[look]?.round }"><LookMark :look="worn" /></span></button>
    <Sheet v-model="sheet" title="Appearance"><AppearanceForm @leave="sheet = false" /></Sheet>
  </template>
  <Popover v-else align="end" label="Appearance">
    <template #trigger="{ toggle, expanded }">
      <button type="button" class="site-tool" v-bind="expanded" @click="toggle"><span class="picture" :style="{ borderRadius: lookColours[look]?.round }"><LookMark :look="worn" /></span><span>Look: {{ titleOf(look) }}</span></button>
    </template>
    <template #default="{ close }"><div class="panel"><AppearanceForm @leave="close" /></div></template>
  </Popover>
</template>

<style scoped>
.picture { flex: none; width: 1.875rem; overflow: hidden; border: var(--ui-border-width) solid var(--ui-nav-muted); border-radius: var(--ui-radius-sm); }
.panel { width: 25rem; padding: var(--ui-space-4); }
</style>
