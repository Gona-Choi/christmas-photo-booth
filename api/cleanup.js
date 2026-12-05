// Vercel Cron (see vercel.json): deletes QR uploads older than 24 hours.
// Needs these Vercel environment variables (set them in the Vercel dashboard, never in code):
//   VITE_SUPABASE_URL          – the project URL
//   SUPABASE_SERVICE_ROLE_KEY  – Supabase "service_role" / secret key
//   CRON_SECRET                – any long random text; Vercel sends it with cron calls

const KEEP_MS = 24 * 60 * 60 * 1000

export async function GET(request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return new Response('unauthorized', { status: 401 })
  }
  const base = process.env.VITE_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!base || !key) return new Response('missing env', { status: 500 })

  const headers = { apikey: key, 'content-type': 'application/json' }
  if (key.startsWith('eyJ')) headers.authorization = `Bearer ${key}`

  const cutoff = Date.now() - KEEP_MS
  let removed = 0
  for (let round = 0; round < 20; round++) {
    const res = await fetch(`${base}/storage/v1/object/list/booth`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ prefix: 'u', limit: 1000, offset: 0, sortBy: { column: 'created_at', order: 'asc' } }),
    })
    if (!res.ok) return new Response(`list failed: ${await res.text()}`, { status: 500 })
    const old = (await res.json())
      .filter((f) => f.id && Date.parse(f.created_at) < cutoff)
      .map((f) => `u/${f.name}`)
    if (!old.length) break
    const del = await fetch(`${base}/storage/v1/object/booth`, {
      method: 'DELETE',
      headers,
      body: JSON.stringify({ prefixes: old }),
    })
    if (!del.ok) return new Response(`delete failed: ${await del.text()}`, { status: 500 })
    removed += old.length
    if (old.length < 1000) break
  }
  return Response.json({ removed })
}
