// What to say to an agent about a guide. The texts for pieces, looks, applications and the whole
// collection stand in site/files/prompts.ts.
import { home } from '../files/prompts'

export const guidePrompt = ({ slug, title }: { slug: string; title: string }): string => [
  `Follow the guide "${title}" of govengers/ui for what we build next in this project.`,
  '',
  `Read ${home}patterns/${slug}.md. It says what goes where, in which states, and why. Read the page of each piece it names before you use the piece; ${home}llms.txt lists them all and says how to copy one.`,
].join('\n')
