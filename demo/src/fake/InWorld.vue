<script setup lang="ts">
// What stands in it reads from a world of its own: another one than the starter's, or the starter's in a
// state somebody wants to see (nothing in it yet, still loading, not answering) or with other rows in it
// (`change`). The page around it goes on.
import { computed, onScopeDispose, provide, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { createLivePair } from '@/api/runtime'
import { livePairKey } from '@/api/vue'
import { createFakeEngine, type FakeEngine, type Showing } from './engine'
import { speak } from './german'
import type { World } from './world'

const props = defineProps<{ world: World; show?: Showing; change?: (engine: FakeEngine) => void }>()
const engine = createFakeEngine(props.world)
props.change?.(engine)
if (props.show) engine.show(props.show)
const { locale } = useI18n({ useScope: 'global' })
watch(locale, (now) => speak(engine.store, now), { immediate: true })
const pair = createLivePair({ identity: () => 'demo:ada', client: { baseURL: '/api/v1', fetch: engine.fetch }, connection: { url: 'ws://fake/api/v1/socket', WebSocket: engine.WebSocket } })
provide(livePairKey, computed(() => pair))
onScopeDispose(() => pair.end())
</script>

<template><slot /></template>
