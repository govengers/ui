// The folder `.feedback/` of a project, one folder in it per commentary. Git is told to leave it alone by
// a file of its own: a voice never gets into a commit.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Parcel, Recording } from '../../ui/blocks/Commentary/types.ts'

export const folderName = '.feedback'
/** What may be written: the names the page gives, and nothing that leads elsewhere. */
export const allowed = (id: string, name: string): boolean => /^[\w-]{8,40}$/.test(id) && /^(recording\.json|(audio|picture)-\d{1,4}\.(webm|m4a|ogg|webp))$/.test(name)

export function write(root: string, id: string, name: string, data: Uint8Array): void {
  if (!allowed(id, name)) throw new Error(`not a file of a commentary: ${id}/${name}`)
  const folder = join(root, folderName)
  mkdirSync(join(folder, id), { recursive: true })
  if (!existsSync(join(folder, '.gitignore'))) writeFileSync(join(folder, '.gitignore'), '*\n')
  writeFileSync(join(folder, id, name), data)
}

/** The one file a browser saved, as a folder; its name. */
export function unpack(root: string, path: string): string {
  const parcel = JSON.parse(readFileSync(path, 'utf8')) as Partial<Parcel>
  if (parcel.commentary !== 1 || !parcel.id || !parcel.files) throw new Error(`${path} is no commentary`)
  for (const { name, data } of parcel.files) write(root, parcel.id, name, Buffer.from(data, 'base64'))
  return parcel.id
}

export const recordingIn = (folder: string): Recording => JSON.parse(readFileSync(join(folder, 'recording.json'), 'utf8')) as Recording

export interface Kept { id: string; folder: string; /** `commentary.md` is there. */ written: boolean; /** `tasks.md` is there: somebody works through it, or has. */ taken: boolean }

/** Every commentary of the project, the oldest first. */
export function all(root: string): Kept[] {
  const folder = join(root, folderName)
  if (!existsSync(folder)) return []
  return readdirSync(folder).sort().map((id) => ({ id, folder: join(folder, id) })).filter((each) => statSync(each.folder).isDirectory() && existsSync(join(each.folder, 'recording.json')))
    .map((each) => ({ ...each, written: existsSync(join(each.folder, 'commentary.md')), taken: existsSync(join(each.folder, 'tasks.md')) }))
}
