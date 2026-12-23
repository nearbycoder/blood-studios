import { type Project } from '../core/types'
import { parseProject } from '../core/validate'

const name = 'blood-studios'
export type Saved = { p: Project; updated: number }
let db: Promise<IDBDatabase> | undefined
function open() {
  return (db ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(name, 1)
    req.onupgradeneeded = () => req.result.createObjectStore('projects', { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }))
}
export async function save(p: Project) {
  const db = await open()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction('projects', 'readwrite')
    tx.objectStore('projects').put({ id: p.id, p, updated: Date.now() })
    tx.oncomplete = () => {
      localStorage.setItem(name, p.id)
      resolve()
    }
    tx.onabort = () => reject(tx.error)
  })
}
export async function recents() {
  const db = await open()
  return new Promise<Saved[]>((resolve, reject) => {
    const req = db.transaction('projects').objectStore('projects').getAll()
    req.onsuccess = () => resolve(req.result.sort((a: Saved, b: Saved) => b.updated - a.updated))
    req.onerror = () => reject(req.error)
  })
}
export async function restore() {
  const key = localStorage.getItem(name)
  if (!key) return
  const db = await open()
  return new Promise<Project | undefined>((resolve, reject) => {
    const req = db.transaction('projects').objectStore('projects').get(key)
    req.onsuccess = () => {
      try {
        resolve(req.result ? parseProject(req.result.p) : undefined)
      } catch (e) {
        reject(e)
      }
    }
    req.onerror = () => reject(req.error)
  })
}
export function download(p: Project) {
  const href = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = href
  link.download = p.title + '.blood.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 3000)
}
