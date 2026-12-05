import { useEffect, useState } from 'react'
import { cloudReady } from '../lib/cloud'
import { LangToggle, tr, useT } from '../lib/i18n'
import { useWakeLock } from '../lib/input'
import { useRemoteClient } from '../lib/remote'

/** The page a phone opens (from the pairing QR) to press the booth's shutter. */
export default function Remote({ code }: { code: string }) {
  if (!cloudReady) return <div className="remote"><p>{tr('저장소가 연결되지 않았어요', 'Storage is not connected')}</p></div>
  return <RemoteInner code={code} />
}

function RemoteInner({ code }: { code: string }) {
  const t = useT()
  const { status, last, shoot } = useRemoteClient(code)
  const [pressed, setPressed] = useState(0)
  const [msg, setMsg] = useState('')
  useWakeLock(true)

  useEffect(() => {
    if (!last) return
    setMsg(last.ok ? tr('📸 찰칵!', '📸 Snap!') : tr('포토부스가 지금 촬영 화면이 아니에요', 'The photo booth is not on the camera screen'))
    const t = setTimeout(() => setMsg(''), 2500)
    return () => clearTimeout(t)
  }, [last])

  useEffect(() => {
    if (!pressed) return
    const t = setTimeout(() => setMsg((m) => m || tr('포토부스가 응답하지 않아요', 'The photo booth is not responding')), 2500)
    return () => clearTimeout(t)
  }, [pressed])

  return (
    <div className="remote">
      <LangToggle className="guest-lang" />
      <h2>🎄 {t('리모컨', 'Remote')}</h2>
      <div className={`remote-status ${status}`}>
        {status === 'ready'
          ? t('● 포토부스와 연결됨', '● Connected to the photo booth')
          : status === 'connecting'
            ? t('연결하는 중…', 'Connecting…')
            : t('포토부스를 찾는 중… (포토부스가 켜져 있나요?)', 'Looking for the photo booth… (is it open?)')}
      </div>
      <button
        className="remote-btn"
        disabled={status !== 'ready'}
        onClick={() => {
          setMsg('')
          shoot()
          setPressed((p) => p + 1)
          navigator.vibrate?.(30)
        }}
      >
        📸
      </button>
      <p className="remote-msg">
        {msg || (
          <>
            {t('카메라를 터치하면 사진이 찍혀요', 'Tap the camera to take a photo')}
            <br />
            {t('(5초 기다릴 필요 없음)', '(no need to wait 5 seconds)')}
          </>
        )}
      </p>
    </div>
  )
}
