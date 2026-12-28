// How a document of the site begins: which look, theme, density and motion. `first` stands alone,
// without imports, because it also runs in the head of the page before anything is painted
// (demo/plugins/head.ts writes its source there); presets.ts asks the same one when the scripts run.
//
// The address counts first, then what this person chose last, then what the page itself stands in.
// Nobody chose yet: the home page takes look and theme of the application it shows.
export interface First {
  look: string
  theme: 'auto' | 'light' | 'dark'
  density: 'comfortable' | 'compact'
  motion: 'system' | 'reduced' | 'full'
  /** Somebody asked for this look, by a press or by a link. */
  chosen: boolean
  /** The same for the theme and the density. */
  themeChosen: boolean
  densityChosen: boolean
}

export interface Known {
  /** Every look, the site's own first. */
  looks: readonly string[]
  samples: readonly { id: string; look: string; theme?: string | undefined; density?: string | undefined }[]
  /** The ids on the home page, in its order. */
  home: readonly string[]
}

/** What the home page and /apps show, in their order; the starter application only until there is another one. */
export function applications<Sample extends { id: string }>(samples: readonly Sample[]): Sample[] {
  const found = ['accounting', 'erp', 'documents', 'projects', 'chat', 'agents'].flatMap((id) => samples.filter((sample) => sample.id === id))
  return found.length > 0 ? found : [...samples]
}

/** `path` is the address below the site's base: `''`, `ui/Button`, `app/starter/orders`. `stored` reads what is kept under `demo.<key>`. */
export function first(path: string, search: string, stored: (key: string) => string | null, known: Known): First {
  const asked = new URLSearchParams(search)
  const pick = <Value extends string>(all: readonly Value[], values: (string | null | undefined)[]): Value =>
    (values.find((value) => all.includes(value as Value)) as Value | undefined) ?? all[0]!
  const id = /^app\/([^/]+)/.exec(path)?.[1]
  const bar = id !== undefined && asked.get('bare') !== '1'
  const sample = known.samples.find((each) => each.id === id)
  const shown = known.home.includes(asked.get('app')!) ? asked.get('app') : known.home[0]
  const own = path === '' ? known.samples.find((each) => each.id === shown) : sample
  const memory = (key: string): string | null => (id === undefined ? stored(key) : null)
  const wish = [asked.get('look'), memory('preset')]
  const themes = ['auto', 'light', 'dark'] as const
  const light = [asked.get('theme'), memory('theme')]
  const dense = [asked.get('density'), memory('density')]
  const densities = ['comfortable', 'compact'] as const
  return {
    // The bar around a sample application is the site's own and always looks the same.
    look: bar ? known.looks[0]! : pick(known.looks, [...wish, own?.look]),
    theme: pick(themes, [...light, own?.theme, stored('theme')]),
    density: bar ? 'compact' : pick(densities, [dense[0], sample?.density, dense[1]]),
    motion: pick(['system', 'reduced', 'full'], [stored('motion')]),
    chosen: wish.some((look) => known.looks.includes(look as string)),
    themeChosen: light.some((theme) => themes.includes(theme as 'auto')),
    densityChosen: dense.some((density) => densities.includes(density as 'compact')),
  }
}
