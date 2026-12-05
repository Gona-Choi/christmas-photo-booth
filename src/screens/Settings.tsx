import { useEffect, useState } from 'react'
import { TRIGGER_KEYS } from '../lib/input'
import { cloudReady, remoteLink } from '../lib/cloud'
import { useT } from '../lib/i18n'
import { remoteCode } from '../lib/remote'
import { getSetting, setSetting } from '../lib/util'
import { Qr } from './QrSheet'

export default function Settings({ onClose, phones }: { onClose: () => void; phones: number }) {
  const t = useT()
  const [mirror, setMirror] = useState(getSetting('mirror', true))
  const [keys, setKeys] = useState<{ key: string; code: string; ok: boolean; t: number }[]>([])

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      e.preventDefault()
      setKeys((k) => [{ key: e.key, code: e.code, ok: TRIGGER_KEYS.has(e.key), t: Date.now() }, ...k].slice(0, 6))
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  return (
    <div className="modal" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>{t('설정', 'Settings')}</h2>

        <label className="toggle">
          <input
            type="checkbox"
            checked={mirror}
            onChange={(e) => {
              setMirror(e.target.checked)
              setSetting('mirror', e.target.checked)
            }}
          />
          <span>{t('거울처럼 좌우 반전 (셀카 모드)', 'Mirror the camera (selfie mode)')}</span>
        </label>

        <h3>📱 {t('폰 리모컨', 'Phone remote')}</h3>
        {cloudReady ? (
          <div className="remote-pair">
            <Qr text={remoteLink(remoteCode())} size={150} />
            <p className="muted">
              {t(
                '다른 폰으로 이 QR을 찍으면 그 폰이 셔터 버튼이 돼요. (같은 와이파이가 아니어도 돼요)',
                'Scan this QR with another phone to turn it into a shutter button. (It does not need to be on the same Wi-Fi.)',
              )}
              <br />
              {phones > 0 ? (
                <b className="ok">● {t(`폰 ${phones}대 연결됨`, `${phones} phone${phones === 1 ? '' : 's'} connected`)}</b>
              ) : (
                t('아직 연결된 폰이 없어요', 'No phone connected yet')
              )}
            </p>
          </div>
        ) : (
          <p className="muted">{t('온라인 저장소(Supabase)를 연결하면 쓸 수 있어요.', 'Available once online storage (Supabase) is connected.')}</p>
        )}

        <h3>{t('블루투스 리모컨 테스트', 'Bluetooth remote test')}</h3>
        <p className="muted">
          {t(
            '블루투스 리모컨을 이 기기(아이패드·노트북)에 연결하고 버튼을 눌러보세요. 아래에 ✅가 뜨면 셔터로 쓸 수 있어요. 아무것도 안 뜨면 이 리모컨은 웹에서 인식이 안 되는 거예요. (셀카봉 리모컨은 볼륨 키를 보내서 안 될 수 있어요)',
            'Pair a Bluetooth remote with this device (iPad or laptop) and press its button. If a ✅ shows up below, it works as a shutter. If nothing shows up, the web app cannot see this remote. (Selfie-stick remotes send volume keys and may not work.)',
          )}
        </p>
        <div className="keylog">
          {keys.length === 0 ? (
            <span className="muted">{t('버튼을 기다리는 중…', 'Waiting for a button…')}</span>
          ) : (
            keys.map((k) => (
              <div key={k.t} className={k.ok ? 'ok' : 'no'}>
                {k.ok ? '✅' : '⚠️'} key: <b>{k.key === ' ' ? 'Space' : k.key}</b> · code: {k.code || '-'}
                {!k.ok && t(' (셔터로 등록 안 된 키)', ' (not a shutter key)')}
              </div>
            ))
          )}
        </div>

        <button className="btn primary" onClick={onClose}>
          {t('닫기', 'Close')}
        </button>
      </div>
    </div>
  )
}
