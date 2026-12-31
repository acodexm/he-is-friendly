import { diskArchive } from './archive'
import { makeServer } from './server'
const { http, server } = await makeServer({
  archive: diskArchive(process.env.ROOM_DB_PATH || '.data/rooms.sqlite'),
  origins: process.env.ALLOWED_ORIGINS,
  dev: process.env.NODE_ENV !== 'production',
  trustProxy: process.env.TRUST_PROXY === '1',
})
const port = Number(process.env.PORT || process.env.GAME_PORT || 2567)
http.listen(port, '0.0.0.0', () => console.info('Osiedle Słoneczne · serwer na porcie ' + port))
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => void server.gracefullyShutdown(false))
