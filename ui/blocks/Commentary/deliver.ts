// Where a commentary goes when it is over: to the desk, a small service of the dev server that writes it
// into the project's folder (scripts/commentary/vite.ts), or, where there is none, into one file the browser saves.
import type { Parcel } from './types'

export interface Files { id: string; files: { name: string; data: Blob }[] }

/** What became of it. */
export type Handed =
  /** In a folder of the project; `text` is what was said, as far as it is written down, `why` what kept it from being. */
  | { to: 'desk'; folder: string; text?: string; why?: 'no-key' | string }
  | { to: 'file'; name: string }

/** The desk's address: the dev server writes it into the page. */
export const deskOf = (page: Document = document): string | undefined => page.querySelector<HTMLMetaElement>('meta[name="commentary-desk"]')?.content || undefined

export async function deliver(parcel: Files, desk = deskOf()): Promise<Handed> {
  if (!desk) return await save(parcel)
  const send = async (name: string, body: Blob | string): Promise<Response> => {
    // The header is one a page from elsewhere may not send without asking.
    const answer = await fetch(`${desk}${parcel.id}/${name}`, { method: 'POST', headers: { 'x-commentary': '1', 'content-type': 'application/octet-stream' }, body })
    if (!answer.ok) throw new Error(`${answer.status} ${(await answer.text()).slice(0, 200)}`)
    return answer
  }
  for (const { name, data } of parcel.files) await send(name, data)
  return { to: 'desk', ...(await (await send('done', '')).json() as Omit<Extract<Handed, { to: 'desk' }>, 'to'>) }
}

/** One file: a browser asks before a page saves several. */
export async function save({ id, files }: Files): Promise<Handed> {
  const parcel: Parcel = { commentary: 1, id, files: await Promise.all(files.map(async ({ name, data }) => ({ name, data: await base64(data) }))) }
  const name = `commentary-${id}.json`
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(parcel)], { type: 'application/json' })), download: name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
  return { to: 'file', name }
}

const base64 = (data: Blob): Promise<string> => new Promise((done, fail) => {
  const reader = new FileReader()
  reader.onload = () => done(String(reader.result).replace(/^[^,]*,/, ''))
  reader.onerror = () => fail(reader.error)
  reader.readAsDataURL(data)
})
