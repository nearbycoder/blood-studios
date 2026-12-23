import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import '@fontsource-variable/inter/wght.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { X } from 'lucide-react'
import { useStudio } from './editor/session'
import { Stage } from './editor/Stage'
import { Header, MobileNavigation } from './editor/Header'
import { LeftPanel } from './editor/Library'
import { Inspector } from './editor/Inspector'
import { DirectorPanel, SceneCards } from './editor/Storyboard'
import { Timeline } from './editor/Timeline'
import { Dialogs } from './editor/Dialogs'
import { connectLive } from './editor/live'
import { keydown } from './editor/shortcuts'
import './editor/ui.css'
import './editor/timeline.css'
import './editor/dialogs.css'
import './editor/storyboard.css'
import './editor/responsive.css'

function App() {
  const e = useStudio()
  const [error, fail] = useState('')
  useEffect(() => {
    e.init().catch((err) => fail(err.message))
    addEventListener('keydown', keydown)
    return () => removeEventListener('keydown', keydown)
  }, [])
  useEffect(() => {
    if (e.ready) return connectLive()
  }, [e.ready, e.liveEnabled])
  if (error)
    return (
      <div className="startup">
        <img src="/icon.svg" width="38" alt="" />
        <b>Could not open Blood Studios</b>
        <span>{error}</span>
        <button onClick={() => location.reload()}>Reload</button>
      </div>
    )
  if (!e.ready)
    return (
      <div className="startup">
        <img src="/icon.svg" width="42" alt="" />
        Blood Studios
      </div>
    )
  return (
    <div className={'app ' + (e.board ? 'board ' : '') + (e.maximize ? 'full-stage' : '')}>
      <Header />
      <div className="workbench">
        {!e.board && <LeftPanel />}
        <Stage />
        {e.board ? (
          <>
            <SceneCards />
            <DirectorPanel />
          </>
        ) : (
          <Inspector />
        )}
      </div>
      {!e.board && (
        <>
          <Timeline />
          <MobileNavigation />
        </>
      )}
      <Dialogs />
      {e.notice && (
        <div className="toast" role="status" onClick={() => e.set({ notice: '' })}>
          {e.notice}
          <X size={14} />
        </div>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
