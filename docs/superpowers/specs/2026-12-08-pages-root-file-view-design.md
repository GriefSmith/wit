# Pages folder in the file view

The file view shows the resolved absolute directory the server is reading, and can switch that directory. The page view does not change.

This replaces the column-tree stack in [the chrome layout](2026-11-15-chrome-layout-design.md): search is no longer above the tree. Search, New page, rename, delete, drag, ⌘K, and the tree's selection behavior stay as that spec describes them, except the stack order and the open-page rule after a folder change.

The directory is `WIT_PAGES_ROOT` in the repo-root `.env`. `GET /config` already returns the resolved path as `pages_root`. `get_pages_root()` reads the process environment on every call. `load_dotenv` does not override a variable that is already set. Uvicorn's `--reload` does not watch `.env`.

## Column

The tree column, top to bottom:

1. The pages-folder bar.
2. `SidebarTree` in manage mode, New page included, unchanged.
3. The existing page-search field.

The page column does not mount the bar. The Vite proxy entry for `/config` already forwards `/config/pages-root` and `/config/choose-folder`.

The path in the bar is one line, in `--wit-font-code`. When it does not fit, the bar keeps the start and the final segment and puts `…` between them. Its `title` is the full path. The modal's text field shows the whole path and scrolls horizontally. No new color tokens. The disabled Change button uses the existing disabled opacity of `0.45`.

Search keeps its pill, shortcut hint, and `id="wit-page-search-input"`. In the tree column its results anchor above the field (`bottom: calc(100% + 6px)` on `.wit-column-tree .wit-page-search-results`) so the list is not clipped by the bottom of the column. The gap that used to sit under search sits above it, between the tree and the field.

Until the first config response, the bar shows the label "Pages" and no path, and Change is disabled. The tree still shows the page list.

## Pages folder bar

The bar reads `GET /config` when the tree column mounts. It stays the first row of the tree column. A border on all four sides, in the existing muted border color and width, and a `2px` radius (`--wit-radius`) mark it as the file view's top bar. The bar is the full width of the column, with padding inside the border.

The bar's Change button is thinner and quieter than the other chrome buttons. Its background is transparent, its label is the muted color, its vertical padding is `0.12rem`, its horizontal padding is `0.4rem`, and its type is `0.75rem`. Hover keeps the transparent background and moves the label to the body text color. Focus uses the existing chrome focus ring. It still opens the modal.

`changeDisabled` is true while the mounted editor is dirty. Change is then disabled, and the bar shows "Save the open page before changing folders." The server does not know about unsaved edits. The file view is the gate.

If `GET /config` fails, the bar shows "Couldn't read the pages folder.", Change stays disabled, and a Retry control calls `GET /config` again. The page list is left as it is.

## Change dialog

Change opens one modal over the file view. It is the only place a path is typed, browsed, or confirmed. The modal is a `dialog` card centered in the file view (the tree column), both horizontally and vertically. It does not use the rename dialog's compact card. The app top bar and the rail stay sharp and outside the overlay. While the modal is open, the file view behind the card is blurred by `8px`, and that same file view carries the existing dialog dim, `rgba(0, 0, 0, 0.35)`, so the card stays readable. Pointer input to the file view is blocked until the modal closes.

The card fits inside the file view. Its width is `min(28rem, 100%)` of the column, and its padding is `1rem 1.25rem`. The content is one left-aligned column, each block the full inner width, so the stack shares one vertical edge and sits inside the border. The path field scrolls horizontally inside that width. The blocks, in order:

- Title: "Change pages root?"
- "Now" shows the current resolved path.
- "Next" is a text field prefilled with that same path.
- "Browse…" is present only when `choose_folder` is true. It calls `POST /config/choose-folder` and, on a path, writes that path into the field. It does not apply the folder.
- While that request is in flight, Browse is disabled and the dialog shows "Waiting for the folder dialog…".
- A cancelled folder dialog leaves the field as it was and shows no error.
- A failed folder dialog shows its message in the dialog and leaves the field as it was.
- When `shell_overrides_file` is true, the dialog includes "A shell export of WIT_PAGES_ROOT wins the next time wit starts." The change still applies for this session.
- "Keep this folder" and Escape close the dialog with no request. Escape does nothing while an apply or a folder dialog request is in flight.
- "Change" is the only commit. It applies the field. "Keep this folder" does not.

The client rejects a blank trimmed field with "Enter a folder path." and does not call the server. `pagesRootFieldError` in `frontend/src/lib/pagesRoot.ts` returns that sentence for a blank trimmed string and `null` otherwise.

A 200 whose resolved path differs from the path the dialog opened with closes the dialog, shows that absolute path in the bar, and leaves the column in tree mode. A 200 for the same path closes the dialog and does nothing else. A 400, 409, or 500 from the apply stays in the dialog, shows `detail`, and leaves the live folder and the open page as they are.

## Open page after a change

Success here means a 200 whose resolved path differs from the path the dialog opened with. It runs in this order. `closePage()` sets its flag synchronously, before the new page list is stored:

1. `closePage()`.
2. Clear the tree selection.
3. Load the new page list.

`closePage()`:

- Sets `suppressAutoOpen`.
- Replaces the history entry with no page id and removes the `page` query.
- Removes `wit-last-location` from `localStorage`.
- Sets the open page to none.

The navigation hook's missing-page effect still opens the first page when the current id is absent, including the stale-list exception it has today. `missingPageFallbackSuppressed` in `frontend/src/lib/missingPageFallback.ts` returns true when `suppressAutoOpen` is set. The effect checks it first and skips the fallback. The flag clears only when a non-null page id is committed. `closePage()`'s null commit does not clear it. A later browser reload with no `page` query follows today's startup rule and opens the first page of the new folder, because the stored last page was removed and will not point at the previous folder.

`usePages.refresh` is unchanged for other callers. The folder change loads the list through `replacePages()`. On success `replacePages()` stores the new payload and clears the page-list error. On failure it stores an empty payload (`pages: []`, `tags_index: {}`, `duplicate_warnings: []`) and sets the error. The dialog is already closed before `replacePages()` runs. The existing error article and its Retry button then show, and Retry calls `refresh()`. The bar keeps the new path. The previous folder's pages are not left on screen.

## Server

`backend/app/pages_root.py` owns the config payload, the apply, and the folder dialog. `get_pages_root()` stays in `storage.py`.

Before `load_dotenv`, startup records whether `WIT_PAGES_ROOT` is already in the environment. That flag is `shell_overrides_file`. A later apply does not clear it.

`GET /config` returns:

```json
{
  "pages_root": "/absolute/path",
  "shell_overrides_file": false,
  "choose_folder": true
}
```

`pages_root` is `str(get_pages_root())`. `choose_folder` is true when `sys.platform == "darwin"`.

`PUT /config/pages-root` takes `{ "pages_root": "<string>" }`. The server strips the string, applies `expanduser`, and `resolve`s it from the process working directory, the same way `get_pages_root()` resolves a relative value. An empty directory is valid.

- Blank: 400, detail "Enter a folder path."
- Not an existing directory: 400, detail "That path is not a folder."
- The directory exists and listing it raises: 400, detail "Can't read that folder."
- The resolved path equals the current root: 200 and the config object. No write. The open page stays.
- Otherwise the write below, then 200 and the config object.

The `.env` path defaults to the repo-root file `load_dotenv` already uses. Callers, including tests, can pass a different file. The apply holds a lock. A second apply while it is held returns 409, detail "A folder change is already in progress."

The write uses `set_key` for `WIT_PAGES_ROOT` only, `quote_mode="always"`, `follow_symlinks=False`. The stored value is the resolved absolute path. `set_key` creates the file when it is missing and leaves every other line in place. After that write succeeds, the process sets `os.environ["WIT_PAGES_ROOT"]` to the same absolute path.

If `set_key` fails, the process environment is left unchanged and the response is 500 with the write error. If the process update fails after the write, the previous file value is written back with `set_key`, or removed with `unset_key` when the key was absent. The response is then 500. When the restore also fails, the detail includes both failures.

`POST /config/choose-folder` takes no body. It does not write `.env` and does not change the process environment. A second call while a dialog is open returns 409, detail "A folder dialog is already open." Off macOS it returns 501, detail "The folder dialog is only available on macOS."

The dialog opener is injectable. The default opener runs `osascript` `choose folder` with the prompt "Select the pages folder". When the current pages root is an existing directory, it is the dialog's default location. A path is escaped as an AppleScript string. The returned POSIX path is resolved to an absolute path with no trailing slash. User cancel is exit status 1 and becomes 204 with an empty body. Any other failure uses the process stderr as the 500 detail.

The default opener is the only code that starts `osascript`.

## Docs

The Configuration sections of `README.md` and `RUNBOOK.md` keep the hand-edit instructions. Each gains a sentence: the file view can switch the folder for the running server and writes `WIT_PAGES_ROOT`, and a shell export of that variable still wins the next time wit starts.

## Tests

`backend/tests/test_config.py` runs under `make test`. Every case passes its own `.env` path and, for the dialog, its own opener. No test writes the repo `.env` or starts Finder.

- `GET /config` returns the resolved absolute path, the shell-override flag, and `choose_folder`. The flag is read through the accessor tests can replace. The import-time check itself is the one line before `load_dotenv`.
- An existing directory is written to the test `.env` and the process environment then matches it. `GET /pages` returns the markdown page in a directory that has one, and returns 200 with an empty page list for an empty directory.
- A blank string, a missing path, a file, and an unreadable directory are rejected. The process path is unchanged.
- The same resolved path returns 200 and does not write.
- A failed `set_key` leaves the process path. A failed process update after a successful write restores the previous key, or removes it when it was absent.
- A second apply during the first returns 409.
- The folder dialog returns a resolved path and does not change the live root. Cancel returns 204. A non-cancel failure returns 500. A second dialog returns 409.

`frontend/test/pagesRoot.test.ts` is a `node:test` file, added to the `test` target in the `Makefile`. It covers `pagesRootFieldError` (the blank sentence, and `null` for a non-blank string) and `missingPageFallbackSuppressed` (true when the flag is set, false when it is clear).

The modal, the blur behind it, the column order, the bordered pages-folder bar, the thinner Change button, and the unchanged page view are checked by hand in the file view. The title reads "Change pages root?" and the commit button reads "Change". Dirty blocks the bar's Change button. Success clears the open page and loads the new tree. A rejected path leaves the old tree. The page column has no folder bar.
