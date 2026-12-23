import { studio as e } from './session'
import { openFile } from './Header'
import { type Tool } from './session'
const tools: Record<string, Tool> = {
  v: 'Select',
  g: 'Move',
  r: 'Rotate',
  s: 'Scale',
  b: 'Rig',
  h: 'Pan',
  o: 'Orbit',
  p: 'Pen',
}
export function keydown(ev: KeyboardEvent) {
  if (!e.ready || e.popup || ev.defaultPrevented) return
  const target = ev.target as HTMLElement
  if (target.isContentEditable || target.matches('input,textarea,select,[role="textbox"]')) return
  const key = ev.key.toLowerCase()
  if (ev.ctrlKey || ev.metaKey) {
    switch (key) {
      case 'z':
        e.undo(ev.shiftKey)
        break
      case 'y':
        e.undo(true)
        break
      case 's':
        void e.save()
        e.toast('Saving locally')
        break
      case 'o':
        openFile()
        break
      case 'd':
        e.duplicate()
        break
      case 'enter':
        e.modal('Export')
        break
      default:
        return
    }
  } else if (key in tools) e.setTool(tools[key])
  else
    switch (key) {
      case ' ':
        if (!ev.repeat) e.play()
        break
      case 'escape':
        e.set({ maximize: false, tool: 'Select', mobile: undefined, showRig: false, cameraView: false })
        e.play(false)
        break
      case 'f':
        e.frame()
        break
      case 'c':
        e.toggleView()
        break
      case 'i':
        e.toggleKey(true)
        break
      case 'k':
        e.cut()
        break
      case 'm':
        e.mute()
        break
      case 'home':
        e.seek(0)
        break
      case 'end':
        e.seek(e.duration)
        break
      case 'arrowleft':
        if (ev.shiftKey) e.jumpKey(-1)
        else e.seek(e.time - 1 / e.p.fps)
        break
      case 'arrowright':
        if (ev.shiftKey) e.jumpKey(1)
        else e.seek(e.time + 1 / e.p.fps)
        break
      case 'arrowup':
        e.jump(e.current.index - 1)
        break
      case 'arrowdown':
        e.jump(e.current.index + 1)
        break
      case 'delete':
      case 'backspace':
        e.remove()
        break
      case '?':
        e.modal('Shortcuts')
        break
      case 'a':
        if (ev.shiftKey) e.modal('Add')
        else return
        break
      default:
        return
    }
  ev.preventDefault()
}
