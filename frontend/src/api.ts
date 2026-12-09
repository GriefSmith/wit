import type { OpenerPutBody } from './lib/openerSidecar'
import type { PageDetail, PageMeta, PagesPayload } from './types'

async function parseJson<T>(r: Response): Promise<T> {
  if (!r.ok) {
    const text = await r.text()
    throw new Error(text || r.statusText || String(r.status))
  }
  return r.json() as Promise<T>
}

function normalizePageRow(p: PageMeta): PageMeta {
  const o = (p as { order?: unknown }).order
  const order = typeof o === 'number' && Number.isFinite(o) ? o : 0
  return { ...p, order }
}

export async function fetchPages(): Promise<PagesPayload> {
  const r = await fetch('/pages')
  const raw = await parseJson<PagesPayload>(r)
  return {
    ...raw,
    pages: raw.pages.map(normalizePageRow),
  }
}

export async function fetchPage(id: string): Promise<PageDetail> {
  const r = await fetch(`/pages/${encodeURIComponent(id)}`)
  return parseJson<PageDetail>(r)
}

export async function putPageContent(
  id: string,
  payload: { markdown_body?: string; editor_overlay?: string | null },
): Promise<void> {
  const r = await fetch(`/pages/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!r.ok) {
    const text = await r.text()
    throw new Error(text || r.statusText)
  }
}

export async function deletePageOverlay(id: string): Promise<void> {
  const r = await fetch(`/pages/${encodeURIComponent(id)}/overlay`, {
    method: 'DELETE',
  })
  // 204 has an empty body; Vite's proxy can also surface it as a failed fetch.
  if (r.status === 204 || r.ok) {
    return
  }
  const text = await r.text()
  throw new Error(text || r.statusText || String(r.status))
}

export async function createPage(body: {
  title: string
  parent?: string
  id?: string
}): Promise<{ id: string }> {
  const r = await fetch('/pages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: body.title,
      parent: body.parent ?? '',
      ...(body.id !== undefined && body.id !== '' ? { id: body.id } : {}),
    }),
  })
  return parseJson<{ id: string }>(r)
}

export async function patchPageMeta(
  id: string,
  patch: {
    parent?: string
    title?: string
    order?: number
    new_id?: string
  },
): Promise<{ id: string }> {
  const r = await fetch(`/pages/${encodeURIComponent(id)}/meta`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
  return parseJson<{ id: string }>(r)
}

export async function deletePage(id: string): Promise<void> {
  const r = await fetch(`/pages/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!r.ok) {
    const text = await r.text()
    let message = text || r.statusText || String(r.status)
    try {
      const j = JSON.parse(text) as { detail?: string }
      if (typeof j.detail === 'string') {
        message = j.detail
      }
    } catch {
      /* use raw text */
    }
    throw new Error(message)
  }
}

export async function fetchOpener(id: string): Promise<unknown> {
  const r = await fetch(`/pages/${encodeURIComponent(id)}/opener`)
  return parseJson<unknown>(r)
}

export async function putOpener(id: string, body: OpenerPutBody): Promise<void> {
  const r = await fetch(`/pages/${encodeURIComponent(id)}/opener`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!r.ok) {
    const text = await r.text()
    throw new Error(text || r.statusText)
  }
}

export type PagesRootConfig = {
  pages_root: string
  shell_overrides_file: boolean
  choose_folder: boolean
}

async function readDetail(response: Response): Promise<string> {
  const text = await response.text()
  try {
    const body = JSON.parse(text) as { detail?: unknown }
    if (typeof body.detail === 'string') {
      return body.detail
    }
  } catch {
    /* use the raw text */
  }
  return text || response.statusText || String(response.status)
}

export async function fetchPagesRoot(): Promise<PagesRootConfig> {
  const response = await fetch('/config')
  if (!response.ok) {
    throw new Error(await readDetail(response))
  }
  return response.json() as Promise<PagesRootConfig>
}

export async function putPagesRoot(pagesRoot: string): Promise<PagesRootConfig> {
  const response = await fetch('/config/pages-root', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pages_root: pagesRoot }),
  })
  if (!response.ok) {
    throw new Error(await readDetail(response))
  }
  return response.json() as Promise<PagesRootConfig>
}

export async function choosePagesFolder(): Promise<string | null> {
  const response = await fetch('/config/choose-folder', { method: 'POST' })
  if (response.status === 204) {
    return null
  }
  if (!response.ok) {
    throw new Error(await readDetail(response))
  }
  const body = (await response.json()) as { pages_root: string }
  return body.pages_root
}
