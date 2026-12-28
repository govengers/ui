// The files scripts/site.ts writes beside the pages, read as an agent reads them. The dev server has
// none of them and answers every address with the page itself, which is not the file.
const kept = new Map<string, Promise<string | undefined>>()

async function get(file: string): Promise<string | undefined> {
  try {
    const answer = await fetch(`${import.meta.env.BASE_URL}${file}`)
    if (!answer.ok || answer.headers.get('content-type')?.includes('text/html')) return undefined
    return await answer.text()
  } catch {
    return undefined
  }
}

/** The text of a file, or undefined when it is not there; read once. */
export function read(file: string): Promise<string | undefined> {
  const known = kept.get(file)
  if (known) return known
  const text = get(file)
  kept.set(file, text)
  // A failure is not kept: the next press asks again.
  void text.then((got) => { if (got === undefined) kept.delete(file) })
  return text
}

export const bytes = (text: string): number => new TextEncoder().encode(text).length
