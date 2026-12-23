import { PanelsTopLeft, SlidersHorizontal as Controls, Workflow } from 'lucide-react'
import { useState, useEffect } from 'react'
import {
  ChevronDown,
  FolderOpen,
  CloudCheck,
  Undo2,
  Redo2,
  Upload,
  Settings,
  Keyboard,
  ImagePlus,
  Save,
  MonitorPlay,
  History,
  Sparkles,
  Info,
  FileDown,
  FileUp,
  FilePlus2,
  SlidersHorizontal,
  PanelLeft,
  CloudAlert,
} from 'lucide-react'
import { useStudio, studio } from './session'
import { Button, Divider, Icon, Menu, MenuItem, Spinner } from './controls'
import { type ExportEntry } from '../core/types'
import { json } from './jobs'
import { importArt } from './Library'

export function openFile() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json,application/json'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    try {
      if (file.size > 16000000) throw Error('Choose a project file under 16 MB.')
      studio.open(JSON.parse(await file.text()))
    } catch (err) {
      studio.toast('Could not open that project. ' + (err as Error).message.slice(0, 160), 6000)
    }
  }
  input.click()
}
function WatchExport() {
  const e = useStudio(),
    id = e.p.id
  const [item, show] = useState<ExportEntry>()
  useEffect(() => {
    const token = new AbortController()
    const refresh = () =>
      json<ExportEntry[]>('/api/exports?project=' + encodeURIComponent(id), { signal: token.signal })
        .then((rows) => show(rows.find((row) => row.projectId === id && row.report)))
        .catch(() => {})
    void refresh()
    addEventListener('focus', refresh)
    return () => {
      token.abort()
      removeEventListener('focus', refresh)
    }
  }, [id, e.result?.report])
  if (!item || item.projectId !== id)
    return (
      <Icon
        className="export-history"
        icon={History}
        label="Watch previous exports"
        onClick={() => e.modal('History')}
      />
    )
  return (
    <button
      className="watch-export"
      aria-label="Watch latest MP4"
      title={'Watch latest export · ' + new Date(item.time).toLocaleString()}
      onClick={() => {
        e.play(false)
        e.set({ result: item, popup: 'Files' })
      }}
    >
      <MonitorPlay size={16} />
      <span>Watch MP4</span>
    </button>
  )
}
export function Header() {
  const e = useStudio(),
    p = e.p
  useEffect(() => {
    document.title = p.title + ' · Blood Studios'
  }, [p.title])
  return (
    <header className="header">
      <div className="header-side">
        <Menu
          button={
            <button className="brand" aria-label="File menu">
              <img src="/icon.svg" alt="" />
              <strong>
                Blood <span>Studios</span>
              </strong>
            </button>
          }
        >
          {(close) => {
            const act = (fn: () => void) => () => {
              close()
              fn()
            }
            return (
              <>
                <MenuItem icon={FilePlus2} onClick={act(() => e.modal('New'))}>
                  New project
                </MenuItem>
                <MenuItem icon={Sparkles} onClick={act(() => e.modal('Generate'))}>
                  New short from prompt
                </MenuItem>
                <MenuItem icon={FolderOpen} onClick={act(() => e.modal('Projects'))}>
                  My projects
                </MenuItem>
                <MenuItem icon={FileUp} onClick={act(openFile)} shortcut="Ctrl O">
                  Open file
                </MenuItem>
                <MenuItem icon={ImagePlus} onClick={act(importArt)}>
                  Import image
                </MenuItem>
                <hr />
                <MenuItem
                  icon={Save}
                  onClick={act(() => {
                    void e.save()
                    e.toast('Saved locally')
                  })}
                  shortcut="Ctrl S"
                >
                  Save project
                </MenuItem>
                <MenuItem icon={FileDown} onClick={act(e.file)}>
                  Download project
                </MenuItem>
                <MenuItem icon={History} onClick={act(() => e.modal('History'))}>
                  Export history
                </MenuItem>
                <hr />
                <MenuItem icon={Settings} onClick={act(() => e.modal('Settings'))}>
                  Project settings
                </MenuItem>
                <MenuItem icon={Keyboard} onClick={act(() => e.modal('Shortcuts'))}>
                  Keyboard shortcuts
                </MenuItem>
                <MenuItem icon={Info} onClick={act(() => e.modal('About'))}>
                  About Blood Studios
                </MenuItem>
              </>
            )
          }}
        </Menu>
        <Divider />
        <button className="project-switch" onClick={() => e.modal('Projects')} title="Switch projects">
          <span>{p.title}</span>
          <ChevronDown size={13} />
        </button>
        <span
          className="save-state"
          title={
            e.saved === 'saved' ? 'Saved to this browser' : e.saved === 'saving' ? 'Saving…' : 'Save failed'
          }
        >
          {e.saved === 'saving' ? (
            <Spinner size={15} />
          ) : e.saved === 'error' ? (
            <CloudAlert className="accent" size={16} />
          ) : (
            <CloudCheck size={16} />
          )}
        </span>
      </div>
      <div className="mode-tabs">
        <button aria-pressed={e.board} onClick={() => e.switchWorkspace(true)}>
          <PanelsTopLeft size={16} />
          Storyboard
        </button>
        <button aria-pressed={!e.board} onClick={() => e.switchWorkspace(false)}>
          <Controls size={15} />
          Advanced
        </button>
      </div>
      <div className="header-side right">
        <Icon label="Undo (Ctrl Z)" icon={Undo2} disabled={!e.past.length} onClick={() => e.undo()} />
        <Icon
          label="Redo (Ctrl Shift Z)"
          icon={Redo2}
          disabled={!e.future.length}
          onClick={() => e.undo(true)}
        />
        <Divider />
        <button
          className="agent-head"
          aria-label="Connect agents"
          title="Connect agents"
          onClick={() => e.modal('Agents')}
        >
          <Workflow size={16} />
          <span>Agents</span>
          {e.agentCount > 0 && <i />}
        </button>
        <Icon icon={Settings} label="Project settings" onClick={() => e.modal('Settings')} />
        <WatchExport />
        <Button className="primary export-head" icon={Upload} onClick={() => e.modal('Export')}>
          Export
        </Button>
      </div>
    </header>
  )
}
export function MobileNavigation() {
  const e = useStudio()
  return (
    <div className="mobile mobile-nav">
      <button onClick={() => e.set({ mobile: e.mobile === 'scene' ? undefined : 'scene' })}>
        <PanelLeft size={18} />
        Scene
      </button>
      <button onClick={() => e.set({ mobile: undefined })}>
        <MonitorPlay size={18} />
        Stage
      </button>
      <button onClick={() => e.modal('Generate')}>
        <Sparkles size={18} />
        Generate
      </button>
      <button onClick={() => e.set({ mobile: e.mobile === 'properties' ? undefined : 'properties' })}>
        <SlidersHorizontal size={18} />
        Inspector
      </button>
    </div>
  )
}
