import { useEffect, useRef } from 'react'
import type { FrameDef } from '../lib/frames'
import { renderFrame } from '../lib/render'
import { ensureFonts } from '../lib/util'

/** Small picture of a frame with empty, numbered slots. */
export default function FramePreview({ frame, height }: { frame: FrameDef; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const scale = (height / frame.height) * Math.min(window.devicePixelRatio || 1, 2)
  useEffect(() => {
    let alive = true
    void ensureFonts().then(() => {
      if (!alive || !ref.current) return
      renderFrame(ref.current.getContext('2d')!, frame, [], [], {
        scale,
        effect: 'none',
        brightness: 0,
        emptyHints: true,
      })
    })
    return () => {
      alive = false
    }
  }, [frame, scale])
  return (
    <canvas
      ref={ref}
      width={Math.round(frame.width * scale)}
      height={Math.round(frame.height * scale)}
      style={{ height, width: (frame.width / frame.height) * height }}
      className="frame-preview"
    />
  )
}
