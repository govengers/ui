// What a build makes of the tokens. The dev server sends them as they are written, so a colour that the
// build takes apart is seen by nobody before production.
import { fileURLToPath } from 'node:url'
import { expect, test } from 'bun:test'
import { build, type UserConfig } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))

for (const file of ['demo/vite.config.ts', 'templates/project/vite.config.ts']) {
  test(`${file}: light-dark() is left to the browser, so that a part can have a color-scheme of its own`, async () => {
    // A template finds the scripts of its project beside itself; here they stand at the root.
    const here = `${root}node_modules/.cache/build-test/${file.replaceAll('/', '-')}`
    await Bun.write(here, (await Bun.file(root + file).text()).replaceAll("'./scripts/", `'${root}scripts/`))
    const { default: config } = await import(file.startsWith('templates/') ? here : root + file) as { default: UserConfig }
    const { cssTarget } = config.build ?? {}
    const made = await build({ configFile: false, logLevel: 'silent', root, build: { ...(cssTarget ? { cssTarget } : {}), write: false, rolldownOptions: { input: `${root}ui/tokens.css` } } })
    const css = [made].flat().flatMap((one) => ('output' in one ? one.output : [])).map((one) => (one.type === 'asset' ? String(one.source) : '')).join('')
    expect(css).toContain('light-dark(')
    expect(css).not.toContain('--lightningcss-')
  })
}
