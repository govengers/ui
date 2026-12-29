// The faces of a look, ui/fonts/<look>.css, as the site, the copies, the first paint and the tests read them.

export interface Face { family: string; files: string[]; rule: string }

/** Each `@font-face` with the files its `src` names, by their path in ui/fonts, however they are quoted; none for a face of the reader's own system. */
export function facesOf(css: string): Face[] {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@font-face\s*\{([^{}]*)\}/g)].map(([, rule]) => ({
    family: /font-family:\s*(["']?)([^"';]+)\1/.exec(rule!)?.[2]?.trim() ?? '',
    files: [...rule!.matchAll(/\burl\(\s*(["']?)(.*?)\1\s*\)/g)].map(([, , file]) => file!.replace(/^\.\//, '')),
    rule: rule!,
  }))
}

/** Every file of all of them, once. */
export const fontFiles = (css: string): string[] => [...new Set(facesOf(css).flatMap(({ files }) => files))]
