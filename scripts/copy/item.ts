// What is copied, as the site publishes it (`r/<Name>.json`): shadcn's registry-item schema
// (ui.shadcn.com/schema), and in `meta` what that has no field for. scripts/site/registry.ts writes it.

export interface ItemFile { path: string; type: 'registry:file'; target: string; content: string }
/** A file that is no text: fetched from its address. */
export interface Asset { path: string; target: string; address: string }

export interface Item {
  $schema: string
  name: string
  type: 'registry:item'
  title: string
  description: string
  categories: string[]
  dependencies: string[]
  devDependencies?: string[]
  registryDependencies: string[]
  files: ItemFile[]
  docs: string
  meta: {
    commit: string
    /** Its Markdown page, below the site's root. */
    page: string
    tier?: string
    intent: string[]
    /** It reads live data through descriptors from `@/api/api`. */
    livewire: boolean
    /** Every item to have before, dependencies first, itself last. */
    order: string[]
    tokens: string[]
    messages: Record<string, { en: string; de: string }>
    assets?: Asset[]
    /** Values for the %PLACEHOLDERS% of the project's files, from the look. */
    fill?: Record<string, string>
    /** Files a project has anyway: these are sections for their end. */
    append?: string[]
  }
}
