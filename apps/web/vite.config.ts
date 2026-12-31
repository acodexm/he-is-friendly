import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
const rooms = {
  target: 'http://127.0.0.1:' + (process.env.GAME_PORT || '2567'),
  ws: true,
  rewrite: (url: string) => url.replace(/^\/rooms/, ''),
}
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { '/rooms': rooms } },
  preview: { proxy: { '/rooms': rooms } },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
})
