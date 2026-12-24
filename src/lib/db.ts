import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { EffectId, EffectMix } from './effects'
import type { Placement } from './render'

export interface Person {
  id: string
  name: string
  createdAt: number
}

export interface Shot {
  id: string
  personId: string
  createdAt: number
  photo: Blob
  w: number
  h: number
  /** The 5-second countdown before this photo (no audio). */
  clip?: Blob
  clipType?: string
  /** Whether the photo was saved mirrored (the clip is always raw camera). */
  mirrored?: boolean
}

export interface Creation {
  id: string
  personId: string | null
  frameId: string
  createdAt: number
  image: Blob
  placements: Placement[]
  effects?: EffectMix
  /** Older creations: one effect at full strength. */
  effect?: EffectId | 'none'
  brightness: number
  showNames: boolean
  /** Silent MP4/WebM made from the countdown clips. */
  video?: Blob
  videoType?: string
  /** Last QR upload (files are readable for 24 hours). */
  upload?: { id: string; at: number }
  /** Set when the creation was overwritten from the gallery. */
  editedAt?: number
}

interface BoothDB extends DBSchema {
  people: { key: string; value: Person }
  shots: { key: string; value: Shot; indexes: { byPerson: string } }
  creations: { key: string; value: Creation; indexes: { byPerson: string } }
}

let dbp: Promise<IDBPDatabase<BoothDB>> | null = null
function db() {
  dbp ??= openDB<BoothDB>('photo-booth', 1, {
    upgrade(d) {
      d.createObjectStore('people', { keyPath: 'id' })
      d.createObjectStore('shots', { keyPath: 'id' }).createIndex('byPerson', 'personId')
      d.createObjectStore('creations', { keyPath: 'id' }).createIndex('byPerson', 'personId')
    },
  })
  return dbp
}

export const uid = () => crypto.randomUUID()

export async function requestPersistence() {
  try {
    await navigator.storage?.persist?.()
  } catch {
    /* not supported */
  }
}

export async function findOrCreatePerson(name: string): Promise<Person> {
  const clean = name.trim()
  const all = await listPeople()
  const hit = all.find((p) => p.name.toLowerCase() === clean.toLowerCase())
  if (hit) return hit
  const p: Person = { id: uid(), name: clean, createdAt: Date.now() }
  await (await db()).put('people', p)
  return p
}

export async function listPeople() {
  const all = await (await db()).getAll('people')
  return all.sort((a, b) => a.createdAt - b.createdAt)
}

export async function getPerson(id: string) {
  return (await db()).get('people', id)
}

export async function addShot(s: Shot) {
  await (await db()).put('shots', s)
}

export async function getShots(ids: string[]) {
  const d = await db()
  const out = await Promise.all(ids.map((id) => d.get('shots', id)))
  return out.filter((s): s is Shot => !!s)
}

export async function listShots(personId?: string) {
  const d = await db()
  const all = personId ? await d.getAllFromIndex('shots', 'byPerson', personId) : await d.getAll('shots')
  return all.sort((a, b) => a.createdAt - b.createdAt)
}

export async function deleteShot(id: string) {
  await (await db()).delete('shots', id)
}

export async function addCreation(c: Creation) {
  await (await db()).put('creations', c)
}

export async function getCreation(id: string) {
  return (await db()).get('creations', id)
}

export async function updateCreation(id: string, patch: Partial<Creation>) {
  const d = await db()
  const c = await d.get('creations', id)
  if (c) await d.put('creations', { ...c, ...patch })
}

export async function listCreations() {
  const all = await (await db()).getAll('creations')
  return all.sort((a, b) => a.createdAt - b.createdAt)
}

export async function deleteCreation(id: string) {
  await (await db()).delete('creations', id)
}

export async function deletePerson(id: string) {
  const d = await db()
  const tx = d.transaction(['people', 'shots', 'creations'], 'readwrite')
  for (const k of await tx.objectStore('shots').index('byPerson').getAllKeys(id)) await tx.objectStore('shots').delete(k)
  for (const k of await tx.objectStore('creations').index('byPerson').getAllKeys(id))
    await tx.objectStore('creations').delete(k)
  await tx.objectStore('people').delete(id)
  await tx.done
}
