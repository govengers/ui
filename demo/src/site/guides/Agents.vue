<script setup lang="ts">
// /agents: one text for a coding agent, what it reads and runs once it has that text, and what it
// should leave alone. The files are the published ones, to be read here in the agent's place.
import { computed, nextTick, reactive, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Combobox from '../../../../ui/Combobox/Combobox.vue'
import CopyButton from '../../../../ui/CopyButton/CopyButton.vue'
import Field from '../../../../ui/Field/Field.vue'
import RadioGroup from '../../../../ui/RadioGroup/RadioGroup.vue'
import Select from '../../../../ui/Select/Select.vue'
import { formatBytes } from '../../../../ui/format'
import { look } from '../appearance'
import { home } from '../files/prompts'
import { phone } from '../screen'
import { bytes, read } from './published'
import Reader from './Reader.vue'
import { askedFor, choices, kinds, useTask, type Kind } from './tasks'

const route = useRoute()
const router = useRouter()
const asked = askedFor(route.query, look.value)
const kind = ref<Kind>(asked.kind)
const choice = ref(asked.choice)
const { prompt, steps } = useTask(kind, choice)
/** An address breaks behind a slash, not in the middle of a name. What is copied has nothing of that. */
const parts = computed(() => prompt.value.split(/(?<=[^/:]\/)(?=\w)/))

/** What an old link named and is not here. Until somebody chooses there is no text: one for something else would be copied unread. */
const missing = ref(asked.missing)
function pick(value: string | number | null | undefined): void {
  if (!value) return
  choice.value = String(value)
  missing.value = undefined
}
const what = useTemplateRef('what')
/** A name was typed that is none: the text is still about the one before, so it is not to be copied. */
const unnamed = ref(false)
async function check(): Promise<void> {
  await nextTick()
  unnamed.value = what.value?.querySelector<HTMLInputElement>('input[role="combobox"]')?.validity.valid === false
}

/** Both at once: a kind never stands with the choice of another one. */
function ask(next: Kind): void {
  choice.value = askedFor({ for: next }, look.value).choice
  missing.value = undefined
  kind.value = next
}
watch([kind, choice], check)
// A link to another task, or Back to this one, while the page stands. On the way to another page the address is no longer about this one.
watch(() => [route.query['for'], route.query['with']], () => {
  if (!route.path.startsWith('/agents')) return
  const now = askedFor(route.query, look.value)
  kind.value = now.kind
  choice.value = now.choice
  missing.value = now.missing
})
watch([kind, choice, missing], () => {
  if (missing.value) return
  void router.replace({ query: { ...route.query, for: kind.value === 'collection' ? undefined : kind.value, with: kind.value === 'collection' ? undefined : choice.value } })
})

/** The file that lies open. On a phone none does until one is pressed: the steps stand together first. */
const begins = (): string => (phone.value ? '' : steps.value[0]!.file)
const file = ref(begins())
watch([() => steps.value.map((step) => step.file).join(), phone], () => { file.value = begins() })
const press = (name: string): void => { file.value = phone.value && file.value === name ? '' : name }
/** Measured from the text itself, as the agent gets it. */
const sizes = reactive(new Map<string, number>())
watch(steps, (all) => {
  for (const { file: name } of all) if (!sizes.has(name)) void read(name).then((text) => { if (text !== undefined) sizes.set(name, bytes(text)) })
}, { immediate: true })

const skill = '.well-known/agent-skills/govengers-ui/SKILL.md'
void read(skill).then((text) => { if (text !== undefined) sizes.set(skill, bytes(text)) })
const install = `bunx skills add ${home.replace(/\/$/, '')}`
const base = import.meta.env.BASE_URL
const size = (name: string): string => (sizes.has(name) ? formatBytes(sizes.get(name)!, 'en') : '')
const of = computed(() => kinds.find(({ value }) => value === kind.value)?.of)

const never = [
  { not: 'Install a component library, or import from this site', but: 'Everything is copied and belongs to the project. A second library brings a second look.' },
  { not: 'Write a colour, a size or a time as a value', but: 'There is a token for each purpose. A value stays behind when the look or the theme changes.' },
  { not: 'Invent a piece or a prop', but: 'The page of a piece has all of them. What is missing stands in not-here.md, with what to take.' },
  { not: 'Change the look of one page', but: 'A product keeps one look. What it wants differently goes into its tokens, for all pages.' },
  { not: 'Style the inside of a piece from outside', but: 'Its markup changes with an update. Props, slots and tokens stay.' },
]
</script>

<template>
  <article class="agents" data-page="agents">
    <header>
      <h1 class="ui-display">For coding agents</h1>
      <p>Choose a task, copy the prompt and paste it into your coding agent. It reads the rest here and copies what it needs into your project.</p>
    </header>

    <section class="ask" aria-label="The prompt for your agent">
      <div ref="what" class="what" @focusout="check">
        <Field group label="What should it do?"><RadioGroup :model-value="kind" name="task" :options="[...kinds]" @update:model-value="ask($event as Kind)" /></Field>
        <Field v-if="of" :key="kind" :label="of" :error="missing ? `“${missing}” is not here. Choose from the list.` : undefined">
          <Combobox v-if="kind === 'piece' || kind === 'page'" :model-value="missing ? null : choice" name="choice" :options="choices[kind]" required @update:model-value="pick" />
          <Select v-else :model-value="missing ? '' : choice" name="choice" :options="choices[kind].map(({ value, label }) => ({ value: String(value), label }))" @update:model-value="pick" />
        </Field>
      </div>
      <div class="text">
        <CopyButton class="copy" :value="prompt" label="Copy the prompt" size="md" variant="primary" data-action="copyPrompt" :disabled="unnamed || missing !== undefined" />
        <p v-if="missing" class="none">The text stands here as soon as something is chosen.</p>
        <pre v-else tabindex="0" aria-label="The prompt"><template v-for="(part, index) in parts" :key="index"><wbr v-if="index > 0">{{ part }}</template></pre>
      </div>
    </section>

    <section v-if="!missing">
      <h2>What it reads and runs</h2>
      <div class="then">
        <ol>
          <li v-for="step in steps" :key="step.does">
            <p>{{ step.does }}</p>
            <code v-if="step.run" class="run">{{ step.run }}</code>
            <button type="button" v-bind="phone ? { 'aria-expanded': file === step.file } : { 'aria-pressed': file === step.file }" @click="press(step.file)"><span>{{ step.file.split('/').at(-1) }}</span><span class="size">{{ size(step.file) }}</span></button>
            <!-- On a phone the file opens where it was pressed. -->
            <Reader v-if="phone && file === step.file" class="here" :file="file" />
          </li>
        </ol>
        <Reader v-if="!phone && file" :file="file" />
      </div>
    </section>

    <section class="skill">
      <div>
        <h2>Kept for every session</h2>
        <p>A skill carries the way to work with the collection from one session to the next: set up, add, build, check. One page<template v-if="size(skill)">, {{ size(skill) }}</template>.</p>
      </div>
      <div class="install">
        <div class="line"><code>{{ install }}</code><CopyButton :value="install" label="Copy the command" icon-only /></div>
        <p>Or put <a :href="`${base}${skill}`">the file</a> into the project yourself, as <code>.claude/skills/govengers-ui/SKILL.md</code> or <code>.agents/skills/govengers-ui/SKILL.md</code>.</p>
      </div>
    </section>

    <section>
      <h2>What it should not do</h2>
      <dl><div v-for="each in never" :key="each.not"><dt>{{ each.not }}</dt><dd>{{ each.but }}</dd></div></dl>
    </section>
  </article>
</template>

<style scoped>
.agents { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ui-space-12); }
h1 { font-size: var(--ui-text-2xl); }
h2 { font-size: var(--ui-text-xl); }
header p { max-width: var(--ui-measure); margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); font-size: var(--ui-text-lg); }
.ask { display: grid; grid-template-columns: 17rem minmax(0, 1fr); gap: var(--ui-space-8); }
.what { display: grid; align-content: start; gap: var(--ui-space-5); }
.text { display: grid; align-self: start; border-radius: min(var(--ui-radius-card), 0.75rem); background: var(--ui-sunk); }
/* What one comes for stands above what one may read. */
.copy { justify-self: start; margin: var(--ui-space-5) var(--ui-space-5) 0; }
/* It holds the place of the text. */
.none { padding: var(--ui-space-5); color: var(--ui-muted); }
.text pre { max-width: calc(80ch + 2 * var(--ui-space-5)); margin: 0; padding: var(--ui-space-5); font-size: var(--ui-text-sm); line-height: var(--ui-leading); overflow-wrap: anywhere; white-space: pre-wrap; }
.then { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: var(--ui-space-8); margin-block-start: var(--ui-space-5); }
ol { display: grid; align-content: start; gap: var(--ui-space-6); margin: 0; padding-inline-start: var(--ui-space-5); }
li::marker { color: var(--ui-muted); font-weight: var(--ui-weight-semibold); }
.run { display: block; width: fit-content; margin-block-start: var(--ui-space-2); padding: var(--ui-space-1) var(--ui-space-2); border-radius: var(--ui-radius-sm); background: var(--ui-sunk); font-size: var(--ui-text-sm); }
button { display: inline-flex; align-items: center; gap: var(--ui-space-3); min-height: var(--ui-control-h); margin-block-start: var(--ui-space-2); padding: 0 var(--ui-space-3); border: var(--ui-border-width) solid var(--ui-border-strong); border-radius: var(--ui-radius-control); background: var(--ui-surface); color: var(--ui-ink); font-family: var(--ui-font-mono); font-size: var(--ui-text-sm); }
button:is([aria-pressed="true"], [aria-expanded="true"]) { border-color: transparent; background: var(--ui-selected); color: var(--ui-on-selected); }
@media (hover: hover) { button:not([aria-pressed="true"], [aria-expanded="true"]):hover { background: var(--ui-surface-2); } }
.size { font-family: var(--ui-font-sans); }
.size:empty { display: none; }
button:not([aria-pressed="true"], [aria-expanded="true"]) .size { color: var(--ui-muted); }
.skill { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: var(--ui-space-8); }
.skill p { margin-block-start: var(--ui-space-2); color: var(--ui-ink-2); }
.install { min-width: 0; }
.line { display: flex; align-items: center; justify-content: space-between; gap: var(--ui-space-2); padding: var(--ui-space-2) var(--ui-space-2) var(--ui-space-2) var(--ui-space-4); border-radius: var(--ui-radius-control); background: var(--ui-sunk); font-size: var(--ui-text-sm); }
.line code { min-width: 0; overflow-wrap: anywhere; }
.install p { font-size: var(--ui-text-sm); overflow-wrap: anywhere; }
dl { margin: var(--ui-space-4) 0 0; }
dl > div { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: var(--ui-space-1) var(--ui-space-8); padding-block: var(--ui-space-3); border-block-start: var(--ui-border-width) solid var(--ui-divider); }
dt { font-weight: var(--ui-weight-semibold); }
dd { margin: 0; color: var(--ui-ink-2); }
@media (max-width: 48rem) {
  .ask, .then, .skill, dl > div { grid-template-columns: minmax(0, 1fr); }
  .ask { gap: var(--ui-space-5); }
  .skill { gap: var(--ui-space-3); }
  /* What one came for is on the first screen, the text to read under it. */
  .copy { order: 0; justify-self: stretch; margin: var(--ui-space-5) var(--ui-space-5) 0; }
  .here { margin-block-start: var(--ui-space-3); margin-inline-start: calc(-1 * var(--ui-space-5)); }
}
</style>
