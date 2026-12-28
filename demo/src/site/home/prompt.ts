// The text for a coding agent on the start page, the same behind every button there: as soon as
// somebody chose a look, it sets a project up in that one.
import { computed } from 'vue'
import { chosen, look } from '../appearance'
import { lookPrompt, startPrompt } from '../files/prompts'

export const prompt = computed(() => (chosen.value ? lookPrompt(look.value) : startPrompt()))
