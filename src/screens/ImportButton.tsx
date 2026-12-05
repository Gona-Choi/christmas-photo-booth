import { useRef, useState } from 'react'
import type { Shot } from '../lib/db'
import { useT } from '../lib/i18n'
import { importPhotos } from '../lib/importPhotos'

/** "Add photos" button: picks images from the device's photo library and saves them for a person. */
export default function ImportButton({
  personId,
  onImported,
  className = 'btn small',
}: {
  personId: string
  onImported: (shots: Shot[]) => void
  className?: string
}) {
  const t = useT()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  return (
    <>
      <button className={className} disabled={busy} onClick={() => input.current?.click()}>
        {busy ? t('가져오는 중…', 'Adding…') : `📥 ${t('사진 가져오기', 'Add photos')}`}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={async (e) => {
          const files = e.target.files
          if (!files?.length) return
          setBusy(true)
          try {
            onImported(await importPhotos(files, personId))
          } finally {
            setBusy(false)
            e.target.value = ''
          }
        }}
      />
    </>
  )
}
