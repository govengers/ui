// The desk by hand, and for an agent. In package.json: "commentary": "bun src/ui/blocks/Commentary/desk/run.ts"
//
//   bun run commentary                 every commentary of the project; one that is not written down yet is
//   bun run commentary <file>          a file the browser saved, from a site without a dev server
//   bun run commentary <folder>        this one, anew
//   bun run commentary wait            until there is one nobody works through yet: an agent that starts it in
//                                      the background is called when somebody has spoken
import { existsSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { writeDown } from './desk'
import { all, folderName, unpack, type Kept } from './save'

const root = process.cwd()
const [what] = process.argv.slice(2)
const shown = (folder: string): string => relative(root, folder)

async function down(one: Kept | { folder: string }): Promise<boolean> {
  const { text, why } = await writeDown(root, one.folder)
  if (why === 'no-key') console.error(`${shown(one.folder)}: not written down, there is no key. Set OPENROUTER_API_KEY, or COMMENTARY_URL for a server of your own that speaks like OpenAI's.`)
  else if (why) console.error(`${shown(one.folder)}: not written down: ${why}`)
  else console.log(`${shown(one.folder)}/commentary.md: ${text!.slice(0, 160)}${text!.length > 160 ? '...' : ''}`)
  return why === undefined
}

if (what === 'wait') {
  let open: Kept | undefined
  while (!(open = all(root).find(({ written, taken }) => written && !taken))) await new Promise((done) => setTimeout(done, 1000))
  console.log(`${shown(open.folder)}/commentary.md`)
} else if (what) {
  const path = resolve(what)
  if (!existsSync(path)) { console.error(`${what} is not there`); process.exit(1) }
  const folder = statSync(path).isDirectory() ? path : join(root, folderName, unpack(root, path))
  if (!(await down({ folder }))) process.exit(1)
} else {
  const found = all(root)
  if (found.length === 0) console.log(`No commentary in ${folderName}/ yet. Start one in the browser, or give the file it saved.`)
  let well = true
  for (const one of found) {
    if (!one.written) well = (await down(one)) && well
    else console.log(`${shown(one.folder)}/${one.taken ? 'tasks.md: taken up' : 'commentary.md: nobody has worked through it'}`)
  }
  if (!well) process.exit(1)
}
