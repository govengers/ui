<script setup lang="ts">
// FacetPanel (D31): the short facets open beside a list, on a wide screen that has the room. Same model
// and reads as FacetFilter; its Clear takes away only its own facets.
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from '../../Button/Button.vue'
import Checkbox from '../../Checkbox/Checkbox.vue'
import Field from '../../Field/Field.vue'
import Skeleton from '../../Skeleton/Skeleton.vue'
import { isSet, withClause, type FacetClause, type FacetDefinition, type FacetValue } from './facets'
import FacetFailed from './FacetFailed.vue'
import FacetSpan from './FacetSpan.vue'
import { useFacetValues, type FacetSourceProps } from './useFacetValues'

const props = defineProps<FacetSourceProps>()
const emit = defineEmits<{ 'update:modelValue': [clauses: FacetClause[]] }>()

const { t, locale } = useI18n()
const values = useFacetValues(props)
const short = computed(() => props.facets.filter((facet) => facet.short))
watch(() => short.value.map(({ key }) => key), (keys) => keys.forEach(values.read), { immediate: true })
const clauseOf = (key: string): FacetClause => props.modelValue.find((clause) => clause.key === key) ?? { key, values: [] }
const own = computed(() => short.value.some(({ key }) => isSet(clauseOf(key))))
const change = (clause: FacetClause): void => emit('update:modelValue', withClause(props.modelValue, clause))
const clear = (): void => emit('update:modelValue', props.modelValue.filter((clause) => !short.value.some(({ key }) => key === clause.key)))

/** So many are seen at a glance; the rest stands behind a button, unless something in it is ticked. */
const few = 6
const unfolded = ref<ReadonlySet<string>>(new Set())
const shown = (facet: FacetDefinition): FacetValue[] => {
  const all = values.of(facet.key)
  return unfolded.value.has(facet.key) || all.length <= few + 1 ? all : all.filter((value, index) => index < few || value.selected)
}
const unfold = (key: string): void => { unfolded.value = new Set([...unfolded.value, key]) }
const number = (n: number): string => new Intl.NumberFormat(locale.value).format(n)
</script>

<template>
  <div class="ui-facet-panel" role="group" :aria-label="t('ui.filters')">
    <Field v-for="facet in short" :key="facet.key" :label="clauseOf(facet.key).negate ? `${facet.label} ${t('ui.isNot')}` : facet.label" group class="ui-facet-panel__facet" :data-facet="facet.key">
      <FacetSpan v-if="facet.type && facet.type !== 'values'" :facet="facet" :clause="clauseOf(facet.key)" class="ui-facet-panel__span" @change="change" />
      <div v-else class="ui-facet-panel__values" :aria-busy="values.loading(facet.key) || values.old(facet.key) || undefined">
        <div v-if="values.loading(facet.key)" class="ui-facet-panel__waiting" role="status" :aria-label="t('ui.loading')"><Skeleton v-for="width in ['58%', '74%', '46%']" :key="width" :width="width" /></div>
        <p v-else-if="values.of(facet.key).length === 0 && !values.error(facet.key)" class="ui-facet-panel__nothing">{{ t('ui.noOptions') }}</p>
        <Checkbox
          v-for="value in shown(facet)"
          :key="value.value"
          size="sm"
          :model-value="clauseOf(facet.key).values"
          :value="value.value"
          class="ui-facet-panel__box"
          @update:model-value="(ticked) => change({ ...clauseOf(facet.key), values: (ticked as (string | number)[]).map(String) })"
        >
          <span class="ui-facet-panel__value" :data-none="value.count === 0 || undefined"><span>{{ value.label }}</span><span v-if="value.count !== undefined" class="ui-facet-panel__count" :data-old="values.old(facet.key) || undefined">{{ number(value.count) }}</span></span>
        </Checkbox>
        <Button v-if="values.of(facet.key).length > shown(facet).length" variant="ghost" size="sm" class="ui-facet-panel__more" @click="unfold(facet.key)">{{ t('ui.showMore', { n: values.of(facet.key).length - shown(facet).length }) }}</Button>
        <FacetFailed v-if="values.error(facet.key)" :known="values.of(facet.key).length > 0" @retry="values.retry(facet.key)" />
      </div>
    </Field>
    <Button size="sm" class="ui-facet-panel__clear" :disabled="!own" @click="clear">{{ t('ui.clear') }}</Button>
  </div>
</template>

<style scoped>
.ui-facet-panel { display: flex; flex-direction: column; gap: var(--ui-space-5); width: 15rem; max-width: 100%; }
.ui-facet-panel__values { display: flex; flex-direction: column; align-items: stretch; }
.ui-facet-panel__box { width: 100%; }
.ui-facet-panel__box :deep(.ui-checkbox__text) { flex: 1; }
.ui-facet-panel__value { display: flex; justify-content: space-between; gap: var(--ui-space-3); }
.ui-facet-panel__value[data-none] { color: var(--ui-muted); }
.ui-facet-panel__count { color: var(--ui-muted); font-variant-numeric: tabular-nums; transition: opacity var(--ui-duration-fast) var(--ui-ease); }
.ui-facet-panel__count[data-old] { opacity: 0.4; transition-delay: var(--ui-loading-delay); }
.ui-facet-panel__waiting { display: grid; gap: var(--ui-space-4); padding-block: var(--ui-space-2); }
.ui-facet-panel__nothing { margin: 0; color: var(--ui-muted); font-size: var(--ui-text-sm); }
.ui-facet-panel__more, .ui-facet-panel__clear { align-self: flex-start; }
.ui-facet-panel__more { margin-inline-start: calc(-1 * var(--ui-space-2)); }
.ui-facet-panel__span { margin-inline: calc(-1 * var(--ui-space-3)); }
</style>
