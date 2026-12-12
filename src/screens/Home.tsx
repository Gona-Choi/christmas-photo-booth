import { useEffect, useState } from 'react'
import { findOrCreatePerson, listPeople, type Person } from '../lib/db'
import { LangToggle, useT } from '../lib/i18n'
import { unlockAudio } from '../lib/sound'

interface Props {
  onStart: (p: Person) => void
  onArchive: () => void
  onGroup: () => void
  onSettings: () => void
}

export default function Home({ onStart, onArchive, onGroup, onSettings }: Props) {
  const t = useT()
  const [name, setName] = useState('')
  const [people, setPeople] = useState<Person[]>([])
  useEffect(() => {
    void listPeople().then(setPeople)
  }, [])

  const start = async () => {
    if (!name.trim()) return
    unlockAudio()
    onStart(await findOrCreatePerson(name))
  }

  return (
    <div className="home">
      <LangToggle className="home-lang" />
      <button className="remote-setup settings" onClick={onSettings}>
        📱 {t('리모컨 설정', 'Remote setup')}
      </button>
      <div className="home-card">
        <div className="home-deco">🎄 ✨ 🎁</div>
        <h1>
          <img className="home-title" src="/title.png" alt="Christmas Photo Booth" />
        </h1>
        <p className="home-sub">{t('이름을 입력하고 시작해요', 'Type your name to start')}</p>
        <form
          className="name-form"
          onSubmit={(e) => {
            e.preventDefault()
            void start()
          }}
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('이름 (예: Gona)', 'Your name (e.g. Gona)')}
            maxLength={16}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="words"
          />
          <button className="btn primary big" disabled={!name.trim()}>
            {t('시작하기', 'Start')} →
          </button>
        </form>
        {people.length > 0 && (
          <div className="people-chips">
            <span className="muted">{t('이어서 찍기', 'Continue as')}</span>
            {people.map((p) => (
              <button key={p.id} className="chip" onClick={() => setName(p.name)}>
                {p.name}
              </button>
            ))}
          </div>
        )}
        <p className="home-note">
          {t(
            '사진은 이 기기의 보관함에만 저장돼요 · QR로 폰에 받은 링크는 24시간 뒤 사라져요',
            'Photos are saved only on this device · QR phone links disappear after 24 hours',
          )}
        </p>
      </div>
      <div className="home-actions">
        <button className="btn" onClick={onGroup}>
          🎅 {t('단체 9분할 만들기', 'Make a group 3×3 grid')}
        </button>
        <button className="btn" onClick={onArchive}>
          🗂 {t('보관함', 'Gallery')}{' '}
          {people.length > 0 && <small>({people.length}{t('명', people.length === 1 ? ' person' : ' people')})</small>}
        </button>
      </div>
      <footer className="home-credit">
        © {new Date().getFullYear()} Gona · Made with 🧡 for HC
      </footer>
    </div>
  )
}
