import { createRoot } from 'react-dom/client'
import { Client } from '@colyseus/sdk'
import { VERSION } from '@friendly/protocol'

async function openRoom() {
  const client = new Client(import.meta.env.VITE_GAME_SERVER_URL || location.origin + '/rooms')
  const room = await client.create('park', { v: VERSION, name: 'Azor' })
  room.onMessage('frame', () => {})
  document.getElementById('room')!.textContent = room.roomId
}
createRoot(document.getElementById('root')!).render(
  <main>
    <h1>On nic nie zrobi!</h1>
    <button onClick={openRoom}>Utwórz pokój</button>
    <output id="room" />
  </main>,
)
