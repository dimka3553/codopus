// Builds the public tank (main.tsx) into site/tank-view/ from the Codopus app's tank scene. Run by build.sh, which names the
// app's folder (APP_DIR, a checkout of the app with its packages installed) and runs this with the app's own Vite.
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// a production build: JSX compiled for React's production runtime
process.env.NODE_ENV = 'production'
const here = dirname(fileURLToPath(import.meta.url))
const app = process.env.APP_DIR
if (!app) throw new Error('APP_DIR: the Codopus app checkout to build the tank scene from')
const web = join(app, 'apps/web')
const need = createRequire(join(web, 'package.json'))
const react = (await import(need.resolve('@vitejs/plugin-react'))).default
const from = name => dirname(need.resolve(name + '/package.json'))

// The app's design tokens set the page's colour scheme on <html>; the site keeps its own, so only the tokens are taken
const tokensOnly = {
  name: 'tokens-only',
  enforce: 'pre',
  transform(code, id) {
    if (id.endsWith('/design/tokens.css')) return code.replace(/^html(\.dark)?\s*\{[^}]*\}/gm, '')
  },
}

// Leave desktop settings and tooltips out of the public scene. It still follows the browser's reduced-motion preference.
const standaloneScene = {
  name: 'standalone-scene',
  enforce: 'pre',
  load(id) {
    if (id === join(web, 'src/codopus/power.ts')) return 'export const isCalm = () => false; export const subscribeCalm = () => () => {};'
  },
  async resolveId(source, importer, options) {
    if (!/components\/ui\/shared-tooltip$/.test(source) || !importer) return null
    const found = await this.resolve(source, importer, { ...options, skipSelf: true })
    return found && found.id.endsWith('/components/ui/shared-tooltip.tsx') ? join(here, 'stub-tooltip.tsx') : null
  },
}

export default {
  mode: 'production',
  root: here,
  base: '/tank-view/',
  publicDir: false,
  cacheDir: join(process.env.TMPDIR || '/tmp', 'codopus-tank-view-cache'),
  plugins: [tokensOnly, standaloneScene, react()],
  resolve: {
    alias: [
      { find: '@tank', replacement: join(web, 'src/codopus/tank') },
      { find: '@design', replacement: join(web, 'src/codopus/design') },
      { find: /^react$/, replacement: from('react') },
      { find: /^react\/(.*)$/, replacement: from('react') + '/$1' },
      { find: /^react-dom$/, replacement: from('react-dom') },
      { find: /^react-dom\/(.*)$/, replacement: from('react-dom') + '/$1' },
    ],
  },
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    outDir: join(here, '../site/tank-view'),
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    sourcemap: false,
    modulePreload: false,
    // not a library build, which would inline every picture: the art stays files, fetched only when drawn
    rollupOptions: {
      input: join(here, 'main.tsx'),
      preserveEntrySignatures: false,
      output: {
        format: 'es',
        entryFileNames: 'tank-view.js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: a => (a.names || [a.name]).some(n => /\.css$/.test(n || '')) ? 'tank-view.css' : 'art/[name]-[hash][extname]',
      },
    },
  },
}
