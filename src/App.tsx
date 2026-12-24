import { useEffect, useState } from 'react'
import type { Creation, Person } from './lib/db'
import { requestPersistence } from './lib/db'
import { useRemoteHost } from './lib/remote'
import { getFrame, type FrameDef } from './lib/frames'
import { unlockAudio } from './lib/sound'
import { ensureFonts } from './lib/util'
import Archive from './screens/Archive'
import Camera from './screens/Camera'
import Done from './screens/Done'
import Editor from './screens/Editor'
import FrameSelect from './screens/FrameSelect'
import Home from './screens/Home'
import Guest from './screens/GuestRouter'
import Remote from './screens/Remote'
import Settings from './screens/Settings'

type Screen =
  | { name: 'home' }
  /** person is null when picking a frame for the group 3x3 grid. */
  | { name: 'frames'; person: Person | null }
  | { name: 'camera'; person: Person; frame: FrameDef }
  | { name: 'editor'; person: Person | null; frame: FrameDef; shotIds?: string[]; editing?: Creation }
  | { name: 'done'; creationId: string }
  | { name: 'archive' }

const params = new URLSearchParams(location.search)
const remoteParam = params.get('remote')
const isGuest = params.has('d') || params.has('album')

export default function App() {
  if (remoteParam) return <Remote code={remoteParam} />
  if (isGuest) return <Guest />
  return <Booth />
}

function Booth() {
  const [screen, setScreen] = useState<Screen>({ name: 'home' })
  const [settings, setSettings] = useState(false)
  const [fontsOk, setFontsOk] = useState(false)
  const phones = useRemoteHost()

  useEffect(() => {
    void requestPersistence()
    void ensureFonts().finally(() => setFontsOk(true))
    const unlock = () => unlockAudio()
    window.addEventListener('pointerdown', unlock)
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  if (!fontsOk) return <div className="loading">🎄</div>

  const home = () => setScreen({ name: 'home' })
  const group = () => setScreen({ name: 'frames', person: null })

  let view: React.ReactNode
  switch (screen.name) {
    case 'home':
      view = (
        <Home
          onStart={(person) => setScreen({ name: 'frames', person })}
          onArchive={() => setScreen({ name: 'archive' })}
          onGroup={group}
          onSettings={() => setSettings(true)}
        />
      )
      break
    case 'frames':
      view = (
        <FrameSelect
          person={screen.person}
          onBack={home}
          onShoot={(frame) => screen.person && setScreen({ name: 'camera', person: screen.person, frame })}
          onFromArchive={(frame) =>
            setScreen({ name: 'editor', person: frame.kind === 'grid9' ? null : screen.person, frame })
          }
        />
      )
      break
    case 'camera':
      view = (
        <Camera
          frame={screen.frame}
          person={screen.person}
          onCancel={() => setScreen({ name: 'frames', person: screen.person })}
          onAbort={home}
          onDone={(shotIds) => setScreen({ name: 'editor', person: screen.person, frame: screen.frame, shotIds })}
        />
      )
      break
    case 'editor':
      view = (
        <Editor
          key={screen.frame.id + (screen.shotIds?.join() ?? '') + (screen.editing?.id ?? '')}
          frame={screen.frame}
          person={screen.person}
          sessionShotIds={screen.shotIds}
          editing={screen.editing}
          onBack={() => {
            if (screen.editing) setScreen({ name: 'archive' })
            else if (screen.person) setScreen({ name: 'frames', person: screen.person })
            else home()
          }}
          onDone={(creationId) => setScreen({ name: 'done', creationId })}
        />
      )
      break
    case 'done':
      view = <Done creationId={screen.creationId} onHome={home} onArchive={() => setScreen({ name: 'archive' })} />
      break
    case 'archive':
      view = (
        <Archive
          onBack={home}
          onGroup={group}
          onEdit={(editing, person) =>
            setScreen({ name: 'editor', person, frame: getFrame(editing.frameId), editing })
          }
        />
      )
      break
  }

  return (
    <>
      {view}
      {settings && <Settings phones={phones} onClose={() => setSettings(false)} />}
    </>
  )
}
