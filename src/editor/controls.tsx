import {
  useState,
  useRef,
  useEffect,
  useId,
  type ReactNode,
  type ButtonHTMLAttributes,
  type CSSProperties,
} from 'react'
import { ChevronDown, ChevronRight, Check, X, LoaderCircle, Info, type LucideIcon } from 'lucide-react'
import { clamp } from '../core/types'
import { studio, useStudio } from './session'
import { voices, compatible } from '../core/sound'

type Button = ButtonHTMLAttributes<HTMLButtonElement>
export function Icon({
  icon: Icon,
  label,
  size = 16,
  active,
  className = '',
  ...rest
}: Button & { icon: LucideIcon; label: string; size?: number; active?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={'icon ' + (active ? 'selected ' : '') + className}
      {...rest}
    >
      <Icon size={size} />
    </button>
  )
}
export function Button({ icon: Icon, children, className = '', ...rest }: Button & { icon?: LucideIcon }) {
  return (
    <button type="button" className={'button ' + className} {...rest}>
      {Icon && <Icon size={15} />} {children}
    </button>
  )
}
export function Divider() {
  return <i className="divider" />
}
export function Spinner({ size = 16 }: { size?: number }) {
  return <LoaderCircle className="spin" size={size} />
}
export function Section({
  title,
  action,
  children,
  startOpen = true,
  className = '',
  icon: Icon,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
  startOpen?: boolean
  className?: string
  icon?: LucideIcon
}) {
  const [open, toggle] = useState(startOpen)
  return (
    <section className={'section ' + className}>
      <div className="section-head">
        <button aria-expanded={open} onClick={() => toggle(!open)}>
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          {Icon && <Icon size={14} />}
          {title}
        </button>
        <span className="grow" />
        {action}
      </div>
      {open && <div className="section-body">{children}</div>}
    </section>
  )
}
export function Select<T extends string | number>({
  label,
  value,
  change,
  items,
  children,
  className = '',
  icon: Icon,
  disabled = false,
}: {
  label: string
  value: T
  change: (v: T) => void
  items?: readonly T[]
  children?: ReactNode
  className?: string
  icon?: LucideIcon
  disabled?: boolean
}) {
  return (
    <div title={label} className={'select ' + className + (Icon ? ' with-icon' : '')}>
      {Icon && <Icon size={14} />}
      <select
        disabled={disabled}
        aria-label={label}
        value={value}
        onChange={(e) => change((typeof value === 'number' ? +e.target.value : e.target.value) as T)}
      >
        {items
          ? items.map((i) => (
              <option key={i} value={i}>
                {i}
              </option>
            ))
          : children}
      </select>
      <ChevronDown size={13} />
    </div>
  )
}
export function VoiceSelect({
  engine,
  value,
  change,
  inherit = false,
  label = 'Voice',
}: {
  engine: string
  value: string
  change: (v: string) => void
  inherit?: boolean
  label?: string
}) {
  const ed = useStudio()
  if (engine === 'auto') engine = ed.status?.neutts ? 'neutts' : 'kokoro'
  return (
    <Select label={label} value={value} disabled={engine === 'silent'} change={change}>
      {inherit && <option value="">Use project voice</option>}
      {Object.entries(voices)
        .filter(([id, ,]) => compatible(engine, id) || id === value)
        .map(([id, [name, style, language]]) => (
          <option key={id} value={id} disabled={language === 'ja' && !ed.status?.japanese}>
            {name}
            {id === 'auto' ? '' : ' · ' + style}
          </option>
        ))}
    </Select>
  )
}
export function Field({
  label,
  children,
  className = '',
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={'field ' + className}>
      <span>{label}</span>
      {children}
    </div>
  )
}
export function Toggle({
  label,
  checked,
  change,
  disabled = false,
}: {
  label: string
  checked: boolean
  change: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      role="switch"
      disabled={disabled}
      aria-checked={checked}
      className={'switch ' + (checked ? 'on' : '')}
      onClick={() => change(!checked)}
    >
      <i />
    </button>
  )
}
export function Color({
  value,
  change,
  label,
  withText = false,
}: {
  value: string
  change: (v: string) => void
  label: string
  withText?: boolean
}) {
  return (
    <label className={'color ' + (withText ? 'show-code' : '')} title={label}>
      <i style={{ backgroundColor: value }} />
      {withText && value.toUpperCase()}
      <input aria-label={label} type="color" value={value} onChange={(e) => change(e.target.value)} />
    </label>
  )
}
type Numeric = {
  label: string
  value: number
  change: (n: number) => void
  min?: number
  max?: number
  step?: number
  suffix?: string
  digits?: number
  disabled?: boolean
}
export function Scrub({
  label,
  value,
  change,
  min = -10000,
  max = 10000,
  step = 0.01,
  suffix = '',
  digits = 2,
  axis = '',
  disabled = false,
}: Numeric & { axis?: string }) {
  const [temp, set] = useState<string>()
  const ref = useRef<HTMLInputElement>(null)
  const commit = () => {
    if (temp !== undefined && temp.trim() && Number.isFinite(Number(temp))) change(clamp(+temp, min, max))
    set(undefined)
  }
  return (
    <div className={'scrub axis-' + axis} title={label + ' · drag or type'}>
      {axis && <b>{axis}</b>}
      <input
        aria-label={label}
        disabled={disabled}
        ref={ref}
        inputMode="decimal"
        spellCheck="false"
        value={temp ?? (+value.toFixed(digits)).toFixed(digits) + suffix}
        onFocus={() => {
          set(String(+value.toFixed(Math.max(4, digits))))
          requestAnimationFrame(() => ref.current?.select())
        }}
        onBlur={commit}
        onChange={(e) => set(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
          }
          if (e.key === 'Escape') {
            set(undefined)
            requestAnimationFrame(() => ref.current?.blur())
          }
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault()
            const next = clamp(
              Number(temp ?? value) + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1),
              min,
              max,
            )
            if (Number.isFinite(next)) {
              set(String(+next.toFixed(4)))
              change(next)
            }
          }
        }}
      />
      {!disabled && temp === undefined && (
        <span
          aria-hidden="true"
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.preventDefault()
            const start = e.clientX
            let drag = false
            const move = (ev: PointerEvent) => {
              const dx = ev.clientX - start
              if (Math.abs(dx) > 2 || drag) {
                drag = true
                change(clamp(value + dx * step * (ev.shiftKey ? 0.1 : 1), min, max))
              }
            }
            const up = () => {
              window.removeEventListener('pointermove', move)
              window.removeEventListener('pointerup', up)
              window.removeEventListener('pointercancel', up)
              if (!drag) ref.current?.focus()
            }
            window.addEventListener('pointermove', move)
            window.addEventListener('pointerup', up)
            window.addEventListener('pointercancel', up)
          }}
        />
      )}
    </div>
  )
}
export function Slider({
  label,
  value,
  change,
  min = 0,
  max = 1,
  step = 0.01,
  suffix = '%',
  digits = 0,
  disabled = false,
}: Numeric) {
  const factor = suffix === '%' ? 100 : 1
  return (
    <div className="slider">
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => change(+e.target.value)}
        style={{ '--filled': clamp((value - min) / (max - min)) * 100 + '%' } as CSSProperties}
      />
      <Scrub
        label={label + ' value'}
        value={factor * value}
        step={step * factor}
        min={min * factor}
        max={max * factor}
        change={(v) => change(v / factor)}
        digits={digits}
        suffix={suffix}
        disabled={disabled}
      />
    </div>
  )
}
export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <div className={'hint ' + (error ? 'error' : '')}>
      <Info size={15} />
      <div>{children}</div>
    </div>
  )
}
export function TextName({
  label,
  value,
  change,
  className = '',
  max = 100,
}: {
  label: string
  value: string
  change: (s: string) => void
  className?: string
  max?: number
}) {
  const [draft, set] = useState<string>()
  const ref = useRef<HTMLInputElement>(null)
  return (
    <input
      className={'name ' + className}
      aria-label={label}
      ref={ref}
      maxLength={max}
      value={draft ?? value}
      title="Click to rename"
      onFocus={(e) => {
        set(value)
        e.target.select()
      }}
      onChange={(e) => set(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          set(undefined)
          requestAnimationFrame(() => ref.current?.blur())
        }
      }}
      onBlur={() => {
        const name = draft?.trim()
        if (name && name !== value) change(name)
        set(undefined)
      }}
    />
  )
}
export function Menu({
  button,
  children,
  align = 'left',
  above = false,
}: {
  button: ReactNode
  children: (close: () => void) => ReactNode
  align?: 'left' | 'right' | 'center'
  above?: boolean
}) {
  const [open, toggle] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const click = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) toggle(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') toggle(false)
    }
    addEventListener('pointerdown', click)
    addEventListener('keydown', key)
    return () => {
      removeEventListener('pointerdown', click)
      removeEventListener('keydown', key)
    }
  }, [open])
  return (
    <div className="menu-wrap" ref={ref}>
      <div onClick={() => toggle(!open)}>{button}</div>
      {open && (
        <div className={'menu ' + align + (above ? ' above' : '')}>{children(() => toggle(false))}</div>
      )}
    </div>
  )
}
export function MenuItem({
  icon: Icon,
  children,
  shortcut,
  onClick,
  disabled,
  danger,
}: {
  icon: LucideIcon
  children: ReactNode
  shortcut?: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <button disabled={disabled} className={danger ? 'danger' : ''} onClick={onClick}>
      <Icon size={15} />
      {children}
      {shortcut && <small>{shortcut}</small>}
    </button>
  )
}
export function Dialog({
  title,
  icon: Icon,
  children,
  className = '',
  locked = false,
  onClose,
}: {
  title: string
  icon: LucideIcon
  children: ReactNode
  className?: string
  locked?: boolean
  onClose?: () => void
}) {
  const titleId = useId()
  const ref = useRef<HTMLDialogElement>(null)
  const close = () => {
    if (!locked) onClose ? onClose() : studio.modal()
  }
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={className}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-inner">
        <header>
          <Icon className="accent" size={19} />
          <h2 id={titleId}>{title}</h2>
          <span className="grow" />
          {!locked && <IconClose close={close} />}
        </header>
        {children}
      </div>
    </dialog>
  )
}
function IconClose({ close }: { close: () => void }) {
  return <Icon icon={X} label="Close" onClick={close} />
}
export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="badge">
      <Check size={12} />
      {children}
    </span>
  )
}
