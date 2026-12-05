import { useEffect, useRef } from 'react'

// Keys that Bluetooth remotes / presentation clickers / keyboards commonly send.
export const TRIGGER_KEYS = new Set([
  'Enter',
  ' ',
  'ArrowRight',
  'ArrowLeft',
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'AudioVolumeUp',
  'AudioVolumeDown',
  'VolumeUp',
  'VolumeDown',
  'MediaPlayPause',
  'MediaTrackNext',
  'b',
  'B',
])

const listeners = new Set<() => void>()

/** Presses the shutter from code (the phone remote). Returns false when nothing is listening. */
export function fireTrigger() {
  listeners.forEach((l) => l())
  return listeners.size > 0
}

/** Calls `fn` when a remote/keyboard shutter key (or the phone remote) is pressed. */
export function useTrigger(fn: () => void, enabled = true) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    if (!enabled) return
    const fire = () => ref.current()
    listeners.add(fire)
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return
      if (!TRIGGER_KEYS.has(e.key)) return
      e.preventDefault()
      if (e.repeat) return
      ref.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      listeners.delete(fire)
      window.removeEventListener('keydown', onKey)
    }
  }, [enabled])
}

export function useWakeLock(active = true) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let dead = false
    const req = async () => {
      try {
        lock = await navigator.wakeLock.request('screen')
        if (dead) void lock.release()
      } catch {
        /* ignore */
      }
    }
    void req()
    const onVis = () => document.visibilityState === 'visible' && void req()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      dead = true
      document.removeEventListener('visibilitychange', onVis)
      void lock?.release()
    }
  }, [active])
}
