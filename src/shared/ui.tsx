import { useEffect, useId, useRef, useState } from 'react'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import { AlertCircle, LoaderCircle, X } from 'lucide-react'

export function Button({
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={`button ${className}`} {...props} />
}

export function Action({
  to,
  children,
  secondary = false,
}: {
  to: string
  children: ReactNode
  secondary?: boolean
}) {
  return (
    <Link className={`button ${secondary ? 'secondary' : ''}`} to={to}>
      {children}
    </Link>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>
}

export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="page-heading">
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  )
}

export function Field({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const id = useId()
  return (
    <label className="field" htmlFor={id}>
      {label}
      <input {...props} id={id} />
    </label>
  )
}

export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <div role={error ? 'alert' : 'status'} className={`notice ${error ? 'error' : ''}`}>
      {error && <AlertCircle size={18} aria-hidden="true" />}
      <span>{children}</span>
    </div>
  )
}

export function Loading({ children = 'Loading…' }: { children?: ReactNode }) {
  return (
    <div role="status" className="loading">
      <LoaderCircle size={20} aria-hidden="true" />
      {children}
    </div>
  )
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  )
}

export function ConfirmDialog({
  title,
  children,
  label,
  onConfirm,
}: {
  title: string
  children: ReactNode
  label: string
  onConfirm: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  return (
    <>
      <Button className="secondary" onClick={() => dialog.current?.showModal()}>
        {label}
      </Button>
      <dialog ref={dialog} aria-labelledby={titleId} className="card dialog">
        <div className="flex items-center justify-between gap-4">
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label="Close"
            autoFocus
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <p>{children}</p>
        <div className="flex justify-end gap-2">
          <Button className="secondary" onClick={() => dialog.current?.close()}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              dialog.current?.close()
              onConfirm()
            }}
          >
            {label}
          </Button>
        </div>
      </dialog>
    </>
  )
}

export function Tabs({
  tabs,
  label,
}: {
  tabs: { id: string; label: string; content: ReactNode }[]
  label: string
}) {
  const prefix = useId()
  const [selectedId, setSelectedId] = useState(tabs[0]?.id)
  const selected = tabs.find((tab) => tab.id === selectedId) ?? tabs[0]
  return (
    <>
      <div role="tablist" aria-label={label} className="tabs">
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            id={`${prefix}-tab-${tab.id}`}
            role="tab"
            type="button"
            aria-controls={`${prefix}-panel-${tab.id}`}
            aria-selected={tab === selected}
            tabIndex={tab === selected ? 0 : -1}
            onClick={() => setSelectedId(tab.id)}
            onKeyDown={(event) => {
              const last = tabs.length - 1
              const destinations: Record<string, number> = {
                ArrowLeft: index === 0 ? last : index - 1,
                ArrowRight: index === last ? 0 : index + 1,
                Home: 0,
                End: last,
              }
              const destination = tabs[destinations[event.key] ?? -1]
              if (!destination) return
              event.preventDefault()
              setSelectedId(destination.id)
              document.getElementById(`${prefix}-tab-${destination.id}`)?.focus()
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`${prefix}-panel-${tab.id}`}
          hidden={tab !== selected}
          role="tabpanel"
          tabIndex={0}
          aria-labelledby={`${prefix}-tab-${tab.id}`}
          className="pt-4"
        >
          {tab.content}
        </div>
      ))}
    </>
  )
}

export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  const id = useId()
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    function dismiss(event: KeyboardEvent) {
      if (event.key === 'Escape') setDismissed(true)
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [])
  return (
    <span
      className="tooltip-anchor"
      onPointerEnter={() => setDismissed(false)}
      onFocus={() => setDismissed(false)}
    >
      <span tabIndex={0} aria-label={label} aria-describedby={id}>
        {children}
      </span>
      <span id={id} role="tooltip" className="tooltip" hidden={dismissed}>
        {label}
      </span>
    </span>
  )
}
