import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join, sep } from 'node:path'
import { build } from 'esbuild'

// The Worker target accepts a single ES module. Keep game code and static
// responses in one release, with no external CDN or runtime filesystem.
execFileSync('pnpm', ['--filter', '@friendly/web', 'build'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    VITE_GAME_TRANSPORT: 'sites',
    VITE_GAME_SERVER_URL: process.env.VITE_GAME_SERVER_URL ?? '',
  },
})
const types = {
  '.js': 'text/javascript; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.png': 'image/png',
}
const root = 'apps/web/dist'
const resources = {}
for (const name of readdirSync(root, { recursive: true }).sort()) {
  const file = join(root, name)
  if (!statSync(file).isFile()) continue
  const type = types[extname(name)]
  if (!type) throw Error('Nieobsługiwany plik ' + name)
  resources['/' + name.split(sep).join('/')] = [type, readFileSync(file).toString('base64')]
}
const source = `
import service from './apps/server/src/site.ts'
const files=${JSON.stringify(resources)}
const assets={
 async fetch(req){
   const path=new URL(req.url).pathname
   const entry=files[path==='/'?'/index.html':path]
   if(!Array.isArray(entry))return new Response('Brak pliku',{status:404})
   if(req.method!=='GET'&&req.method!=='HEAD')return new Response(null,{status:405})
   const headers={
    'Content-Type':entry[0],
    'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'no-referrer',
    'Cache-Control':path.startsWith('/assets/')?'public,max-age=31536000,immutable':'no-cache'
   }
   if(req.method==='HEAD')return new Response(null,{headers})
   const binary=atob(entry[1])
   const data=new Uint8Array(binary.length)
   for(let i=0;i<binary.length;i++)data[i]=binary.charCodeAt(i)
   return new Response(data,{headers})
 }
}
export default {fetch(req,env){return service.fetch(req,{DB:env.DB,ASSETS:assets})}}
`
await build({
  stdin: { contents: source, sourcefile: 'worker-entry.mjs', resolveDir: process.cwd() },
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  minify: true,
  legalComments: 'inline',
  logLevel: 'info',
  outfile: 'dist/server/index.js',
})
