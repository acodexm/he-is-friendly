import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { archive, type StoredRoom } from './edge-room'
import { VERSION } from '@friendly/protocol'
import { upgradeRoom } from './upgrade'

export interface Archive {
  save: (code: string, r: StoredRoom) => void
  read: (code: string) => StoredRoom | undefined
  has: (code: string) => boolean
}
export function diskArchive(file: string): Archive {
  mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec(
    'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, version INTEGER, data TEXT NOT NULL)',
  )
  const write = db.prepare('INSERT OR REPLACE INTO rooms(code,version,data) VALUES(?,?,?)')
  const get = db.prepare('SELECT data FROM rooms WHERE code=? AND version IN (3, ?)')
  const check = db.prepare('SELECT 1 FROM rooms WHERE code=?')
  return {
    save(code, r) {
      write.run(code, VERSION, JSON.stringify(r))
    },
    read(code) {
      const record = get.get(code, VERSION)
      if (!record) return
      const r = JSON.parse(String(record.data)) as StoredRoom
      upgradeRoom(r)
      archive(r)
      return r
    },
    has(code) {
      return !!check.get(code)
    },
  }
}
export function memoryArchive(): Archive {
  const data = new Map<string, StoredRoom>()
  return {
    save(code, r) {
      data.set(code, structuredClone(r))
    },
    read(code) {
      const result = data.get(code)
      if (result) {
        const r = structuredClone(result)
        upgradeRoom(r)
        archive(r)
        return r
      }
    },
    has(code) {
      return data.has(code)
    },
  }
}
