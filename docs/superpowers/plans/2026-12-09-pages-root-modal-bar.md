# Pages Root Modal And Bar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Present the pages-folder change as a modal centered on the file view, and mark the pages-folder bar as the file view's top bar.

**Architecture:** The bar stays the first row of `.wit-column-tree`. Its border and the thin Change button are CSS on the existing markup. The change UI stays a non-modal `<dialog open>` rendered inside `PagesRootBar`, but a more specific rule overrides `dialog[open]` so the overlay is `position: absolute` over the column instead of `position: fixed` over the viewport. The dialog element is the dim and the blur. An inner card holds the existing stack, so the card is not blurred. Do not call `showModal()`: that would put a top-layer backdrop over the app top bar and the rail.

**Tech Stack:** React 19, TypeScript, existing CSS in `frontend/src/index.css` and `frontend/src/chrome.css`. No component test runner. No new color tokens.

**Spec:** `docs/superpowers/specs/2026-12-08-pages-root-file-view-design.md`

This plan supersedes only the dialog chrome and the bar chrome in `docs/superpowers/plans/2026-12-09-pages-root-file-view.md`. Server, open-page, and test tasks in that plan stay as they are.

## Global Constraints

- The pages-folder bar stays the first row of the tree column. The page column does not mount it.
- The bar is the full width of the column. A border on all four sides uses `var(--pico-border-width)` and `var(--pico-muted-border-color)`. The radius is `var(--wit-radius)` (`2px`). Padding inside the border is `0.4rem 0.55rem`. No new color tokens.
- The bar's Change button keeps its label, its disabled rule, and the action that opens the modal. Background transparent, border transparent, label `var(--pico-muted-color)`, padding `0.12rem 0.4rem`, font size `0.75rem`, line height `1.2`. Hover keeps the transparent background and sets the label to `var(--pico-color)`. Focus uses the existing `button:focus-visible` ring in `frontend/src/chrome.css`. Disabled opacity stays `0.45` from that same file.
- The modal is centered in the file view, horizontally and vertically. The app top bar and the rail stay sharp and outside the overlay.
- While the modal is open, the file view behind the card is blurred by `8px` and dimmed with `rgba(0, 0, 0, 0.35)`. Pointer input to the file view is blocked until the modal closes. A click on the dim does not close the modal.
- The card width is `min(28rem, 100%)` of the column. Its padding is `1rem 1.25rem`. The stack is one left-aligned column. The title, the current path, the field, Browse, the notes, and the action row each use the card's inner width. The path field scrolls horizontally. Keep this folder and Change stay side by side at the end of that row.
- Title text is `Change pages root?`. The commit button label is `Change`. It still applies the field. `Keep this folder` and Escape still only close. Escape does nothing while an apply or a folder-dialog request is in flight.
- Browse, the blank-path check, the shell note, the waiting text, and the 200 / 400 / 409 / 500 behavior do not change.
- Do not run `git commit` or `git push`. The commit blocks are for the human.

## File structure

- Modify: `frontend/src/index.css` — bar border, thin Change button, column positioning, modal overlay, modal card.
- Modify: `frontend/src/components/PagesRootBar.tsx` — dialog class, card wrapper, title, commit label, Escape listener.
- Unchanged: `frontend/src/components/ColumnTree.tsx`, `frontend/src/chrome.css`, server, and `frontend/test/pagesRoot.test.ts`.

`dialog[open]` in `frontend/src/chrome.css` is `position: fixed; inset: 0; z-index: 999`. That covers the viewport. `.wit-page-search-results` is `z-index: 50` inside the column. The modal rule must win on `position` and sit above that list without covering the rail.

---

### Task 1: Bordered pages-folder bar

**Files:**
- Modify: `frontend/src/index.css` (`.wit-pages-root`, `.wit-pages-root-row button`)
- Test: hand check in the file view. No new test file.

**Interfaces:**
- Consumes: the existing `PagesRootBar` markup. The Change button stays an unclassed `<button type="button">` inside `.wit-pages-root-row`.
- Produces: no new props or functions. Task 2 relies on the bar still being the first child of `.wit-column-tree` and on Change still calling `openDialog`.

- [ ] **Step 1: Replace the bar and button rules**

In `frontend/src/index.css`, replace the `.wit-pages-root` rule and the `.wit-pages-root-row button` rule with:

```css
.wit-pages-root {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.35rem;
  box-sizing: border-box;
  width: 100%;
  margin-bottom: 0.75rem;
  min-width: 0;
  padding: 0.4rem 0.55rem;
  border: var(--pico-border-width) solid var(--pico-muted-border-color);
  border-radius: var(--wit-radius);
}

.wit-pages-root-row button {
  flex: 0 0 auto;
  margin: 0;
  padding: 0.12rem 0.4rem;
  border-color: transparent;
  background: transparent;
  color: var(--pico-muted-color);
  font-size: 0.75rem;
  line-height: 1.2;
}

.wit-pages-root-row button:hover:not(:disabled) {
  border-color: transparent;
  background: transparent;
  color: var(--pico-color);
}
```

Leave the row, path, hint, and field rules as they are. Do not set `outline` on the button. `button:disabled` in `frontend/src/chrome.css` already sets opacity `0.45`. `button:focus-visible` in that file already draws the focus ring. The `:where(...)` hover rule in `chrome.css` has zero class specificity, so the hover rule above keeps the transparent fill.

The hint and the load error stay inside `.wit-pages-root`, so they sit inside the border.

- [ ] **Step 2: Check the bar in the browser**

Run: `make dev`

Open `http://localhost:5173`, show the file view, and confirm:

- The bar is still the first row. Search is still under the tree.
- The bar has a visible border on all four sides, a `2px` radius, and space between that border and the label.
- Change is shorter than Save and Reload. Its fill is transparent and its label is muted.
- Hovering an enabled Change button leaves the fill transparent and darkens the label to the body text color.
- Tabbing to Change shows the existing focus ring.
- With the open page dirty, Change is disabled, faded, and the bar still shows `Save the open page before changing folders.`
- The page column has no folder bar.

There is no component test to add. `frontend/test/pagesRoot.test.ts` does not cover CSS.

- [ ] **Step 3: Commit**

The human runs:

```bash
git add frontend/src/index.css
git commit -m "$(cat <<'EOF'
Mark the pages folder as the file view's top bar.

EOF
)"
```

---

### Task 2: Change modal over the file view

**Files:**
- Modify: `frontend/src/components/PagesRootBar.tsx`
- Modify: `frontend/src/index.css` (`.wit-column-tree`, new dialog and card rules)
- Test: hand check in the file view. No new test file.

**Interfaces:**
- Consumes: `openDialog`, `closeDialog`, `browse`, `useFolder`, `pagesRootFieldError`, and the existing dialog state. `closeDialog` still returns immediately when `browsing` or `applying` is true.
- Produces: dialog class `wit-pages-root-dialog`, card class `wit-pages-root-card`. No new exported function.

- [ ] **Step 1: Close on Escape without covering the window**

`showModal()` would fire `cancel` on Escape and would also cover the viewport. This dialog stays on the `open` attribute. A non-modal dialog does not fire `cancel` on Escape, so add a document listener.

In `PagesRootBar`, after the existing `useEffect` that loads config, add:

```tsx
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
```

Keep the dialog's `onCancel` handler. It still calls `closeDialog()`.

- [ ] **Step 2: Replace the dialog markup**

Replace the `<dialog>` in `PagesRootBar` with this. The order of the blocks stays. The title and the commit label change. `useFolder` is still the commit handler.

```tsx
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
```

Do not add a click handler on the dialog. A click on the dim must not close it. Do not give the dialog `wit-rename-dialog`. The action row may keep `wit-rename-actions`.

- [ ] **Step 3: Position, blur, and fit the card**

`.wit-pages-root` is not positioned, so an absolute dialog inside it uses `.wit-column-tree` as its containing block once that column is positioned.

Add `position: relative` to the existing `.wit-column-tree` rule:

```css
.wit-column-tree {
  position: relative;
  flex: 1 1 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 0.75rem 1rem 1rem;
}
```

Add these rules after `.wit-pages-root-row button:hover:not(:disabled)`:

```css
.wit-column-tree .wit-pages-root-dialog[open] {
  position: absolute;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  width: auto;
  height: auto;
  min-width: 0;
  min-height: 0;
  margin: 0;
  padding: 0;
  border: 0;
  background: rgba(0, 0, 0, 0.35);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  overflow: auto;
}

.wit-pages-root-card {
  box-sizing: border-box;
  width: min(28rem, 100%);
  margin: 0;
  padding: 1rem 1.25rem;
  border: var(--pico-border-width) solid var(--pico-muted-border-color);
  border-radius: var(--wit-radius);
  background: var(--pico-background-color);
  color: var(--pico-color);
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 0.75rem;
}

.wit-pages-root-card > * {
  margin: 0;
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.wit-pages-root-card .wit-pages-root-now,
.wit-pages-root-card .wit-pages-root-field {
  overflow-x: auto;
  white-space: nowrap;
}

.wit-pages-root-card .wit-rename-actions {
  width: 100%;
}

.wit-pages-root-card .wit-rename-actions button {
  width: auto;
}
```

`.wit-column-tree .wit-pages-root-dialog[open]` beats `dialog[open]` on `position`, `inset`, `z-index`, `min-width`, and `min-height`. `z-index: 60` paints the overlay above `.wit-page-search-results` (`z-index: 50`). The overlay box is the column, so the app top bar and the rail stay outside it. `backdrop-filter` blurs the column behind the dialog and does not blur the card. `overflow: auto` lets a short window scroll the card inside the column.

- [ ] **Step 4: Check the modal in the browser**

With `make dev` still running, in the file view:

- Change opens a card centered in the file view. The title is `Change pages root?`. The commit button is `Change`. The other blocks are still Now, Next, Browse when the platform offers it, the shell note when it applies, and `Keep this folder`.
- The file view behind the card is blurred and dimmed. The app top bar and the rail are sharp.
- Clicking the tree or the search field does nothing while the modal is open. Clicking the dim does not close it.
- A long path stays inside the card and scrolls horizontally in the field.
- Escape and `Keep this folder` close the modal and leave the folder unchanged.
- `Change` on the same path closes the modal and leaves the tree as it is.
- A blank field shows `Enter a folder path.` and stays open.
- The page column still has no folder bar.

Run: `node --experimental-strip-types --test frontend/test/pagesRoot.test.ts`

Expected: PASS. That file does not mention the dialog title.

- [ ] **Step 5: Commit**

The human runs:

```bash
git add frontend/src/components/PagesRootBar.tsx frontend/src/index.css
git commit -m "$(cat <<'EOF'
Open the pages-root change as a modal over the file view.

EOF
)"
```
