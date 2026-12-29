<script setup lang="ts">
// The application at the size of a stamp in its own colours, light, dark, or half of each: the tokens are
// `light-dark()` pairs, so a `color-scheme` on the picture is all it takes, in every look.
import type { Theme } from '../../ui/theme'

withDefaults(defineProps<{ theme: Theme; nav?: 'bar' | 'column' | undefined }>(), { nav: 'column' })
</script>

<template>
  <div class="stamp" :data-theme="theme" aria-hidden="true">
    <svg v-for="scheme in theme === 'auto' ? ['light', 'dark'] : [theme]" :key="scheme" viewBox="0 0 96 64" :style="{ colorScheme: scheme }" focusable="false">
      <rect width="96" height="64" class="ground" />
      <template v-if="nav === 'column'">
        <rect width="24" height="64" class="nav" />
        <rect x="4" y="16" width="16" height="7" rx="1.5" class="current" />
        <path d="M6 19.5h10" class="here" />
        <path d="M6 9h10M6 29.5h11M6 38h9M6 46.5h11" class="muted" />
      </template>
      <template v-else>
        <rect width="96" height="13" class="nav" />
        <rect x="25" y="3" width="16" height="7" rx="1.5" class="current" />
        <path d="M28 6.5h10" class="here" />
        <path d="M8 6.500h11M47 6.500h9M62 6.500h9" class="muted" />
      </template>
      <!-- The page: beside a column it begins at 24, under a bar at 0 and a little lower. -->
      <g :transform="nav === 'column' ? undefined : 'translate(-24 9)'">
        <path d="M32 11h22" class="ink" />
        <rect :x="nav === 'column' ? 74 : 98" y="7.5" width="14" height="7" rx="1.5" class="primary" />
        <rect x="32.5" y="21.5" :width="nav === 'column' ? 55 : 79" height="35" rx="2" class="card" />
        <path d="M38 30h24M38 39h17M38 48h21" class="words" />
        <path :d="nav === 'column' ? 'M74 30h8M76 39h6M73 48h9' : 'M98 30h8M100 39h6M97 48h9'" class="ink thin" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.stamp { position: relative; aspect-ratio: 3 / 2; }
.stamp svg { position: absolute; inset: 0; width: 100%; height: 100%; }
/* Like the system: the day on one side of a slanted cut, the night on the other. */
.stamp svg + svg { clip-path: polygon(62% 0, 100% 0, 100% 100%, 38% 100%); }
path { fill: none; stroke-width: 2.5; stroke-linecap: round; }
.ground { fill: var(--ui-bg); }
.nav { fill: var(--ui-nav); }
.current { fill: var(--ui-nav-current); }
.card { fill: var(--ui-card-ground); stroke: var(--ui-border); }
.primary { fill: var(--ui-primary); }
.ink { stroke: var(--ui-ink); }
.here { stroke: var(--ui-on-nav-current); }
.muted { stroke: var(--ui-nav-muted); }
.words { stroke: var(--ui-muted); }
.here, .muted, .words, .thin { stroke-width: 1.5; }
</style>
