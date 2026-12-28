// One line of the cards' own Markdown (code and links) as HTML. The text is ours, read from the
// repository at build time; it is escaped all the same.
const escape = (text: string): string => text.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]!)

/** Without what is written for whoever maintains the collection: "(D115)", "(`Tabs`, D48)", "(P7)", "(livewire D66)". */
export const plainly = (text: string): string => text.replace(/(\s*)\(([^()]*\b[DP]\d+[^()]*)\)/g, (all, space: string, inner: string) => {
  const left = inner.split(/[,;]\s*/).filter((part) => !/^(?:and )?(?:livewire )?[DP]\d+$/.test(part.trim()))
  return left.length === inner.split(/[,;]\s*/).length ? all : left.length === 0 ? '' : `${space}(${left.join(', ')})`
})

export const inline = (text: string): string => escape(plainly(text)).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
