// The names after an @ in MarkdownEditor: asks the page while somebody types, keeps the newest answer,
// and remembers who was offered, so that the preview can show the name.
import { reactive, ref } from 'vue'
import { completeMention, mentionAt, type Replacement } from './editing'

export interface MentionOption {
  /** What is inserted after the @, e.g. a user name without spaces. */
  value: string
  label: string
  hint?: string | undefined
}

export interface MentionsOptions {
  field: () => HTMLTextAreaElement | null
  find: () => ((query: string) => MentionOption[] | Promise<MentionOption[]>) | undefined
  put: (edit: Replacement) => void
}

export function useMentions({ field, find, put }: MentionsOptions) {
  const options = ref<MentionOption[]>([])
  const active = ref(0)
  /** Where the @ stands in the text: the list hangs there, not at the letter that is typed. */
  const at = ref(0)
  const known = reactive<Record<string, string>>({})
  let query = 0

  function close(): void {
    query++
    options.value = []
  }

  async function update(): Promise<void> {
    const element = field()
    const ask = find()
    const mention = element && ask ? mentionAt(element.value, element.selectionStart) : null
    const asked = ++query
    if (mention === null || ask === undefined) {
      options.value = []
      return
    }
    // Until the answer is there only who fits what is typed now can be taken: Enter is meant for the last letter, too.
    const typed = mention.query.toLocaleLowerCase()
    options.value = options.value.filter(({ value, label }) => `${value} ${label}`.toLocaleLowerCase().includes(typed))
    active.value = 0
    let found: MentionOption[]
    try {
      found = await ask(mention.query)
    } catch {
      found = [] // offline or refused: no suggestions, the text stays as typed
    }
    // A newer query, a blur or Escape outdates this answer.
    if (asked !== query || document.activeElement !== element) return
    for (const { value, label } of found) known[value] = label
    at.value = mention.start
    // Somebody has gone on to another name in the meantime: Enter is meant for that one.
    const held = active.value > 0 ? options.value[active.value]?.value : undefined
    options.value = found.slice(0, 8)
    active.value = Math.max(0, options.value.findIndex(({ value }) => value === held))
  }

  function choose(option: MentionOption): void {
    const element = field()
    const edit = element && completeMention(element.value, element.selectionStart, option.value)
    close()
    if (edit) put(edit)
  }

  return { options, active, at, known, update, choose, close }
}
