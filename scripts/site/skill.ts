// The skill as a site offers it (Agent Skills Discovery 0.2.0): skills/govengers-ui/SKILL.md as it is
// in the repository, and an index with its digest, which a client checks.

import { createHash } from 'node:crypto'
import { frontMatter } from '../markdown'
import { read, type Collection, type Files } from './collection'

export const skillName = 'govengers-ui'
export const skillBudget = 20 * 1024

/** `place` puts the addresses of the place it is published at. */
export function skillFiles(collection: Collection, place: (text: string) => string): Files {
  const text = place(read(collection, `skills/${skillName}/SKILL.md`))
  const description = frontMatter(text)?.fields['description'] ?? ''
  const at = '.well-known/agent-skills'
  return new Map([
    [`${at}/${skillName}/SKILL.md`, text],
    [`${at}/index.json`, `${JSON.stringify({
      $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
      skills: [{ name: skillName, type: 'skill-md', description, url: `${skillName}/SKILL.md`, digest: `sha256:${createHash('sha256').update(text).digest('hex')}` }],
    }, null, 2)}\n`],
  ])
}
