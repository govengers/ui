// The words of a guide in blocks: code apart, so that it can be copied. Code inside a list stays where
// it is, or the list would fall into two.
export interface Block { html?: string; code?: string }

const count = (text: string, tag: RegExp): number => text.match(tag)?.length ?? 0

export function blocksOf(html: string): Block[] {
  const out: Block[] = []
  let from = 0
  for (const match of html.matchAll(/<pre\b[^>]*><code>([\s\S]*?)<\/code><\/pre>/g)) {
    const before = html.slice(from, match.index)
    if (count(before, /<(?:ul|ol|blockquote)\b/g) !== count(before, /<\/(?:ul|ol|blockquote)>/g)) continue
    if (before.trim()) out.push({ html: before.trim() })
    out.push({ code: match[1]! })
    from = match.index + match[0].length
  }
  const rest = html.slice(from).trim()
  return rest ? [...out, { html: rest }] : out
}
