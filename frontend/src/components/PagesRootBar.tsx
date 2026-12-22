import { useEffect, useState } from 'react'

import {
  choosePagesFolder,
  fetchPagesRoot,
  putPagesRoot,
  type PagesRootConfig,
} from '../api'
import { pagesRootFieldError } from '../lib/pagesRoot'

type Props = {
  changeDisabled: boolean
  onChanged: () => void | Promise<void>
}

function splitPath(path: string): { start: string; end: string } {
  const slash = path.lastIndexOf('/')
  if (slash <= 0) {
    return { start: '', end: path }
  }
  return { start: path.slice(0, slash + 1), end: path.slice(slash + 1) }
}

export function PagesRootBar({ changeDisabled, onChanged }: Props) {
  const [config, setConfig] = useState<PagesRootConfig | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [openedPath, setOpenedPath] = useState('')
  const [draft, setDraft] = useState('')
  const [browsing, setBrowsing] = useState(false)
  const [applying, setApplying] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const next = await fetchPagesRoot()
        if (!cancelled) {
          setConfig(next)
          setLoadError(null)
        }
      } catch {
        if (!cancelled) {
          setLoadError("Couldn't read the pages folder.")
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [loadAttempt])

  useEffect(() => {
    if (!dialogOpen) {
      return
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      if (browsing || applying) {
        return
      }
      setDialogOpen(false)
      setDialogError(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [dialogOpen, browsing, applying])

  const busy = browsing || applying
  const changeEnabled = config !== null && loadError === null && !changeDisabled
  const parts = config ? splitPath(config.pages_root) : null

  function openDialog() {
    if (!config) {
      return
    }
    setOpenedPath(config.pages_root)
    setDraft(config.pages_root)
    setDialogError(null)
    setDialogOpen(true)
  }

  function closeDialog() {
    if (busy) {
      return
    }
    setDialogOpen(false)
    setDialogError(null)
  }

  async function browse() {
    setBrowsing(true)
    setDialogError(null)
    try {
      const chosen = await choosePagesFolder()
      if (chosen) {
        setDraft(chosen)
      }
    } catch (e) {
      setDialogError(e instanceof Error ? e.message : 'The folder dialog failed.')
    } finally {
      setBrowsing(false)
    }
  }

  async function useFolder() {
    const fieldError = pagesRootFieldError(draft)
    if (fieldError) {
      setDialogError(fieldError)
      return
    }
    setApplying(true)
    setDialogError(null)
    try {
      const next = await putPagesRoot(draft)
      const changed = next.pages_root !== openedPath
      setConfig(next)
      setDialogOpen(false)
      if (changed) {
        await onChanged()
      }
    } catch (e) {
      setDialogError(e instanceof Error ? e.message : 'Could not change the folder.')
    } finally {
      setApplying(false)
    }
  }

  return (
    <div className="wit-pages-root">
      <div className="wit-pages-root-row">
        <span className="wit-pages-root-label">Pages</span>
        {parts ? (
          <span className="wit-pages-root-path" title={config?.pages_root}>
            <span className="wit-pages-root-path-start">{parts.start}</span>
            <span className="wit-pages-root-path-end">{parts.end}</span>
          </span>
        ) : null}
        <button type="button" disabled={!changeEnabled} onClick={openDialog}>
          Change
        </button>
      </div>
      {changeDisabled && config && !loadError ? (
        <p className="wit-muted wit-pages-root-hint">
          Save the open page before changing folders.
        </p>
      ) : null}
      {loadError ? (
        <p className="wit-sidebar-create-error" role="alert">
          {loadError}{' '}
          <button type="button" className="secondary" onClick={() => setLoadAttempt((n) => n + 1)}>
            Retry
          </button>
        </p>
      ) : null}
      <dialog
        className="wit-pages-root-dialog"
        open={dialogOpen}
        aria-labelledby="wit-pages-root-title"
        onCancel={(event) => {
          event.preventDefault()
          closeDialog()
        }}
      >
        {dialogOpen && config ? (
          <div className="wit-pages-root-card">
            <header>
              <strong id="wit-pages-root-title">Change pages root?</strong>
            </header>
            <p className="wit-pages-root-kicker">Now</p>
            <code className="wit-pages-root-now">{openedPath}</code>
            <label className="wit-pages-root-kicker" htmlFor="wit-pages-root-next">
              Next
            </label>
            <input
              id="wit-pages-root-next"
              className="wit-pages-root-field"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            {config.choose_folder ? (
              <button type="button" className="secondary" disabled={busy} onClick={() => void browse()}>
                Browse…
              </button>
            ) : null}
            {browsing ? <p className="wit-muted">Waiting for the folder dialog…</p> : null}
            {config.shell_overrides_file ? (
              <p className="wit-muted">
                A shell export of WIT_PAGES_ROOT wins the next time wit starts.
              </p>
            ) : null}
            {dialogError ? (
              <p className="wit-sidebar-create-error" role="alert">
                {dialogError}
              </p>
            ) : null}
            <div className="wit-rename-actions">
              <button type="button" className="secondary" disabled={busy} onClick={closeDialog}>
                Keep this folder
              </button>
              <button type="button" disabled={busy} onClick={() => void useFolder()}>
                Change
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  )
}
