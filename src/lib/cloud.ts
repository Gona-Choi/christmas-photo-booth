import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Creation } from './db'
import { getLang, tr } from './i18n'
import { videoExt } from './video'

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const BUCKET = 'booth'
export const KEEP_MS = 24 * 60 * 60 * 1000

export const cloudReady = !!(URL_ && KEY)

let client: SupabaseClient | null = null
export function supa() {
  if (!cloudReady) throw new Error(tr('Supabase가 아직 연결되지 않았어요', 'Online storage (Supabase) is not connected yet'))
  client ??= createClient(URL_!, KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  return client
}

export const origin = () => location.origin
// Links carry the booth's language so guests' phones open in the same language.
export const downloadLink = (id: string) => `${origin()}/?d=${id}&lang=${getLang()}`
export const albumLink = () => `${origin()}/?album&lang=${getLang()}`
export const remoteLink = (code: string) => `${origin()}/?remote=${code}&lang=${getLang()}`

const shortId = () => {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789'
  const b = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(b, (x) => a[x % a.length]).join('')
}

/** Uploads the photo (and video, if made) so phones can download them for 24 hours. */
export async function uploadCreation(c: Creation): Promise<{ id: string; at: number }> {
  const id = shortId()
  const s = supa().storage.from(BUCKET)
  const put = async (name: string, blob: Blob, type: string) => {
    const { error } = await s.upload(`u/${name}`, blob, { contentType: type, upsert: false })
    if (error) throw new Error(error.message)
  }
  await put(`${id}.jpg`, c.image, 'image/jpeg')
  if (c.video) {
    const type = (c.videoType ?? 'video/mp4').split(';')[0]
    await put(`${id}.${videoExt(c.videoType)}`, c.video, type)
  }
  return { id, at: Date.now() }
}

export const isFresh = (at?: number) => !!at && Date.now() - at < KEEP_MS - 5 * 60 * 1000

export interface Upload {
  id: string
  createdAt: number
  photo?: { view: string; download: string }
  video?: { view: string; download: string; ext: string }
}

async function sign(paths: string[], download: boolean) {
  if (!paths.length) return new Map<string, string>()
  const { data, error } = await supa()
    .storage.from(BUCKET)
    .createSignedUrls(paths, 60 * 60, download ? { download: true } : undefined)
  if (error) throw new Error(error.message)
  return new Map(data.filter((d) => d.signedUrl).map((d) => [d.path!, d.signedUrl]))
}

async function listFiles(search?: string) {
  const { data, error } = await supa()
    .storage.from(BUCKET)
    .list('u', { limit: 1000, search, sortBy: { column: 'created_at', order: 'desc' } })
  if (error) throw new Error(error.message)
  const cutoff = Date.now() - KEEP_MS
  return data.filter((f) => f.id && f.created_at && Date.parse(f.created_at!) > cutoff)
}

async function toUploads(files: Awaited<ReturnType<typeof listFiles>>, withVideo: boolean): Promise<Upload[]> {
  const ups = new Map<string, Upload>()
  for (const f of files) {
    const id = f.name.split('.')[0]
    const u = ups.get(id) ?? { id, createdAt: Date.parse(f.created_at!) }
    u.createdAt = Math.min(u.createdAt, Date.parse(f.created_at!))
    ups.set(id, u)
  }
  const photos = files.filter((f) => f.name.endsWith('.jpg')).map((f) => `u/${f.name}`)
  const videos = withVideo ? files.filter((f) => !f.name.endsWith('.jpg')).map((f) => `u/${f.name}`) : []
  const [pv, pd, vv, vd] = await Promise.all([
    sign(photos, false),
    sign(photos, true),
    sign(videos, false),
    sign(videos, true),
  ])
  for (const p of photos) {
    const u = ups.get(p.slice(2).split('.')[0])!
    u.photo = { view: pv.get(p)!, download: pd.get(p)! }
  }
  for (const v of videos) {
    const [id, ext] = v.slice(2).split('.')
    ups.get(id)!.video = { view: vv.get(v)!, download: vd.get(v)!, ext }
  }
  return [...ups.values()].filter((u) => u.photo).sort((a, b) => b.createdAt - a.createdAt)
}

/** One upload, or null when it is gone (older than 24 hours). */
export async function getUpload(id: string) {
  if (!/^[a-z0-9]{6,20}$/.test(id)) return null
  const files = (await listFiles(id)).filter((f) => f.name.split('.')[0] === id)
  return (await toUploads(files, true))[0] ?? null
}

/** Everything uploaded in the last 24 hours (the party album). */
export async function listAlbum() {
  return toUploads(await listFiles(), false)
}
