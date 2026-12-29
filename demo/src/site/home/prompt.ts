// The text for a coding agent on the start page, the same behind every button there: it sets a project
// up in the look that is on the screen, as the command beside it does.
import { computed } from 'vue'
import { look } from '../appearance'
import { lookPrompt } from '../files/prompts'

export const prompt = computed(() => lookPrompt(look.value))
