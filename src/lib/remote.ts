import type { RealtimeChannel } from '@supabase/supabase-js'
import { useEffect, useRef, useState } from 'react'
import { cloudReady, supa } from './cloud'
import { fireTrigger } from './input'
import { getSetting, setSetting } from './util'

/** Pairing code shared by the booth and the phone remote (kept on the booth device). */
export function remoteCode() {
  let c = getSetting<string>('remoteCode', '')
  if (!c) {
    const a = 'abcdefghjkmnpqrstuvwxyz23456789'
    c = Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => a[x % a.length]).join('')
    setSetting('remoteCode', c)
  }
  return c
}

const channelName = (code: string) => `booth-${code}`

/** Booth side: listen for "shoot" from paired phones and press the shutter. */
export function useRemoteHost() {
  const [phones, setPhones] = useState(0)
  useEffect(() => {
    if (!cloudReady) return
    const ch = supa().channel(channelName(remoteCode()), { config: { presence: { key: 'booth' } } })
    ch.on('broadcast', { event: 'shoot' }, () => {
      const ok = fireTrigger()
      void ch.send({ type: 'broadcast', event: 'ack', payload: { ok } })
    })
      .on('presence', { event: 'sync' }, () => {
        const st = ch.presenceState()
        setPhones(Object.keys(st).filter((k) => k !== 'booth').length)
      })
      .subscribe((s) => s === 'SUBSCRIBED' && void ch.track({ role: 'booth' }))
    return () => void supa().removeChannel(ch)
  }, [])
  return phones
}

export type RemoteStatus = 'connecting' | 'ready' | 'no-booth'

/** Phone side. */
export function useRemoteClient(code: string) {
  const [status, setStatus] = useState<RemoteStatus>('connecting')
  const [last, setLast] = useState<{ ok: boolean; t: number } | null>(null)
  const chRef = useRef<RealtimeChannel | null>(null)
  useEffect(() => {
    const me = `phone-${Math.random().toString(36).slice(2, 8)}`
    const ch = supa().channel(channelName(code), { config: { presence: { key: me } } })
    chRef.current = ch
    ch.on('broadcast', { event: 'ack' }, ({ payload }) => setLast({ ok: !!payload?.ok, t: Date.now() }))
      .on('presence', { event: 'sync' }, () => setStatus('booth' in ch.presenceState() ? 'ready' : 'no-booth'))
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') void ch.track({ role: 'phone' })
        if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') setStatus('no-booth')
      })
    return () => {
      chRef.current = null
      void supa().removeChannel(ch)
    }
  }, [code])
  const shoot = () => void chRef.current?.send({ type: 'broadcast', event: 'shoot', payload: {} })
  return { status, last, shoot }
}
