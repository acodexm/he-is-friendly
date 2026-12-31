import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { mkdirSync } from 'node:fs'

const bundle = await build({
  entryPoints: ['tests/fixtures/contrast.ts'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  write: false,
  target: 'es2022',
  define: { 'import.meta.env': '{}' },
})
const browser = await chromium.launch({ channel: process.env.GAME_CHROME ? 'chrome' : 'chromium' })
try {
  const page = await browser.newPage({ viewport: { width: 610, height: 890 }, deviceScaleFactor: 1.5 })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setEmulatedVisionDeficiency', { type: 'achromatopsia' })
  await page.setContent(
    '<style>canvas{display:block;position:fixed;inset:0;width:100%;height:100%}body{margin:0}</style><canvas id="world"></canvas><canvas id="overlay"></canvas>',
  )
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  await page.waitForTimeout(1000)
  if (errors.length) throw Error(errors[0])
  mkdirSync('docs/artifacts/v4', { recursive: true })
  await page.screenshot({ path: 'docs/artifacts/v4/oznaczenia.png' })
} finally {
  await browser.close()
}
