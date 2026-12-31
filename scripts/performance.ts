import { chromium, webkit } from '@playwright/test'
import { build } from 'esbuild'
import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus, totalmem, platform, release, arch } from 'node:os'
import type { Page } from '@playwright/test'

const seconds = Number(process.argv[2] ?? 60)
if (!Number.isFinite(seconds) || seconds < 1) throw Error('Podaj czas testu w sekundach.')
const content = (
  await build({
    entryPoints: ['tests/fixtures/stress.ts'],
    write: false,
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'es2022',
    minify: true,
    define: { 'import.meta.env': '{}' },
  })
).outputFiles[0].text
const dir = seconds >= 60 ? 'docs/artifacts/v4' : '.temp'
mkdirSync(dir, { recursive: true })
const hardware = {
  cpu: cpus()[0].model,
  logicalCores: cpus().length,
  memoryGB: Math.round(totalmem() / 1024 ** 3),
  arch: arch(),
  os: platform() + ' ' + release(),
}
const engines = process.argv.slice(3)
for (const name of engines.length ? engines : ['chromium', 'webkit']) {
  const browser = await (name === 'webkit' ? webkit : chromium).launch({
    ...(name === 'webkit' ? {} : { channel: name === 'chrome' ? 'chrome' : 'chromium' }),
  })
  try {
    const page: Page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true,
    })
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setContent(
      '<style>canvas{display:block;position:fixed;inset:0;width:100%;height:100%}body{margin:0}</style><canvas id="world"></canvas><canvas id="overlay"></canvas>',
    )
    await page.addScriptTag({ content })
    const result = await page.evaluate(
      (n) =>
        (
          window as unknown as { measure: (seconds: number) => Promise<Record<string, unknown>> }
        ).measure(n),
      seconds,
    )
    if (errors.length) throw Error(errors[0])
    if (Number(result.minTowers) !== 30 || Number(result.minActive) !== 10)
      throw Error('Niepełna scena kontrolna')
    const record = { hardware, engine: name, version: browser.version(), ...result }
    console.log(JSON.stringify(record))
    writeFileSync(dir + '/performance-' + name + '.json', JSON.stringify(record, null, 2) + '\n')
  } finally {
    await browser.close()
  }
}
