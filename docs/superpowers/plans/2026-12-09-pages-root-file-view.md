# Pages Folder File View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the resolved pages directory on the file view and let the user switch it from one dialog, writing `WIT_PAGES_ROOT` and reloading that folder's pages.

**Architecture:** `backend/app/pages_root.py` resolves a directory, writes only that `.env` key with `set_key`, then updates the process environment. The file-view bar reads `GET /config` and commits through `PUT /config/pages-root`. A macOS folder dialog fills the field and does not commit. A changed folder calls `closePage()` before `replacePages()`, so the missing-page fallback does not open the first page.

**Tech Stack:** FastAPI, python-dotenv, pytest, React 19, TypeScript, existing CSS. Frontend tests use `node --experimental-strip-types --test`. No component test runner.

**Spec:** `docs/superpowers/specs/2026-12-08-pages-root-file-view-design.md`

The dialog chrome and the pages-folder bar border are superseded by `docs/superpowers/plans/2026-12-09-pages-root-modal-bar.md`. Do not reapply the `wit-rename-dialog` card, the title `Read pages from this folder?`, or the commit label `Use this folder` from this plan.

## Global Constraints

- File view only. The page column does not mount the pages-folder bar.
- The tree column order is the pages-folder bar, then `SidebarTree` (New page included), then the existing page-search field.
- The bar shows the resolved absolute path from `GET /config`. Until that response, the label is `Pages`, there is no path, and Change is disabled.
- A path that does not fit keeps its start and final segment with `…` between them. `title` is the full path. The face is `--wit-font-code`. No new color tokens. A disabled Change button stays at opacity `0.45`.
- Search keeps its pill, shortcut hint, and `id="wit-page-search-input"`. In the tree column, `.wit-column-tree .wit-page-search-results` uses `top: auto` and `bottom: calc(100% + 6px)`. The gap sits above the field.
- Change is disabled while the mounted editor is dirty, with the text `Save the open page before changing folders.` The server does not know about unsaved edits.
- A failed `GET /config` shows `Couldn't read the pages folder.` and Retry. The page list stays.
- One dialog, class `wit-rename-dialog`. Title `Read pages from this folder?` Labels `Now` and `Next`. Buttons `Browse…` (only when `choose_folder` is true), `Keep this folder`, and `Use this folder`.
- Browse calls `POST /config/choose-folder` and only fills the field. Cancel shows no error. The waiting text is `Waiting for the folder dialog…`.
- When `shell_overrides_file` is true, the dialog includes `A shell export of WIT_PAGES_ROOT wins the next time wit starts.`
- Escape and `Keep this folder` close the dialog with no request. Escape does nothing while an apply or a folder-dialog request is in flight.
- `pagesRootFieldError` returns `Enter a folder path.` for a blank trimmed string and `null` otherwise. The client does not call the server for that.
- A 200 whose `pages_root` differs from the path the dialog opened with closes the dialog, shows the new path, stays in tree mode, then `closePage()`, clears the tree selection, then `replacePages()`. A 200 for the same path only closes the dialog. A 400, 409, or 500 stays in the dialog and shows `detail`.
- `closePage()` sets `suppressAutoOpen`, removes `wit-last-location`, drops the `page` query, and sets the open page to none. `missingPageFallbackSuppressed` is checked before the existing missing-page fallback, including its stale-list exception. The flag clears only when a non-null page id is committed.
- `usePages.refresh` is unchanged. `replacePages()` on failure stores `{ pages: [], tags_index: {}, duplicate_warnings: [] }` and the error. Retry still calls `refresh()`.
- Startup records `WIT_PAGES_ROOT` in the environment before `load_dotenv`. That flag stays for the process.
- `PUT /config/pages-root` strips, `expanduser`, and `resolve`s from the process cwd. An empty directory is valid. Blank detail is `Enter a folder path.` A non-directory is `That path is not a folder.` An unlistable directory is `Can't read that folder.` The same resolved path returns 200 and does not write.
- The write is `set_key` for `WIT_PAGES_ROOT` only, `quote_mode="always"`, `follow_symlinks=False`, then `os.environ`. A failed write leaves the process unchanged. A failed process update restores the previous file value, or `unset_key` when the key was absent. A second apply returns 409 `A folder change is already in progress.`
- `POST /config/choose-folder` does not write `.env` or the process environment. A second dialog returns 409 `A folder dialog is already open.` Off macOS it returns 501 `The folder dialog is only available on macOS.` User cancel is 204. The default opener is the only code that starts `osascript`.
- Tests pass their own `.env` path and folder opener. No test writes the repo `.env` or starts Finder.
- README and RUNBOOK Configuration sections keep the hand-edit instructions and gain the file-view sentence from the spec.
- Do not run `git commit` or `git push`. The commit blocks are for the human.

## File structure

- `frontend/src/lib/pagesRoot.ts` — `pagesRootFieldError`. No React.
- `frontend/src/lib/missingPageFallback.ts` — `missingPageFallbackSuppressed`. No React.
- `frontend/test/pagesRoot.test.ts` — Node tests for both.
- `backend/app/pages_root.py` — config payload, apply, folder dialog.
- `backend/app/main.py` — record the shell flag, and the three config routes.
- `backend/tests/test_config.py` — API tests. Injected `.env` path and opener.
- `frontend/src/hooks/usePageNavigation.ts` — `closePage` and the suppress flag.
- `frontend/src/hooks/usePages.ts` — `replacePages`. `refresh` stays.
- `frontend/src/api.ts` — config fetch, put, and choose-folder.
- `frontend/src/components/PagesRootBar.tsx` — the bar and the one dialog.
- `frontend/src/components/ColumnTree.tsx` — stack order.
- `frontend/src/App.tsx` — dirty flag, `closePage`, clear selection, `replacePages`.
- `frontend/src/index.css` — bar, and the upward search results.
- `Makefile` — add the new Node test file to `test`.
- `README.md`, `RUNBOOK.md` — one sentence each.

---

### Task 1: Field error and missing-page flag

**Files:**
- Create: `frontend/src/lib/pagesRoot.ts`
- Create: `frontend/src/lib/missingPageFallback.ts`
- Create: `frontend/test/pagesRoot.test.ts`
- Modify: `Makefile:41`

**Interfaces:**
- Consumes: nothing
- Produces:

```ts
export function pagesRootFieldError(value: string): string | null

export function missingPageFallbackSuppressed(suppressAutoOpen: boolean): boolean
```

- [ ] **Step 1: Write the failing test**

Create `frontend/test/pagesRoot.test.ts`:

```ts
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { missingPageFallbackSuppressed } from '../src/lib/missingPageFallback.ts'
import { pagesRootFieldError } from '../src/lib/pagesRoot.ts'

test('pagesRootFieldError rejects a blank path', () => {
  assert.equal(pagesRootFieldError(''), 'Enter a folder path.')
  assert.equal(pagesRootFieldError('   '), 'Enter a folder path.')
  assert.equal(pagesRootFieldError('/Users/you/notes'), null)
})

test('missingPageFallbackSuppressed follows the folder-change flag', () => {
  assert.equal(missingPageFallbackSuppressed(true), true)
  assert.equal(missingPageFallbackSuppressed(false), false)
})
```

Add the test file to the `test` target in `Makefile`:

```make
	node --experimental-strip-types --test $(FRONTEND_DIR)/test/pageStyle.test.ts $(FRONTEND_DIR)/test/openerSidecar.test.ts $(FRONTEND_DIR)/test/tokens.test.ts $(FRONTEND_DIR)/test/pagesRoot.test.ts
```

- [ ] **Step 2: Run the test to verify it fails**

Run from the repo root:

```bash
node --experimental-strip-types --test frontend/test/pagesRoot.test.ts
```

Expected: FAIL. The modules cannot be imported.

- [ ] **Step 3: Write the implementations**

Create `frontend/src/lib/pagesRoot.ts`:

```ts
export function pagesRootFieldError(value: string): string | null {
  if (value.trim() === '') {
    return 'Enter a folder path.'
  }
  return null
}
```

Create `frontend/src/lib/missingPageFallback.ts`:

```ts
export function missingPageFallbackSuppressed(suppressAutoOpen: boolean): boolean {
  return suppressAutoOpen
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run:

```bash
node --experimental-strip-types --test frontend/test/pagesRoot.test.ts
```

Expected: PASS. Both tests pass.

- [ ] **Step 5: Hand the human the commit**

Do not run these.

```bash
git add frontend/src/lib/pagesRoot.ts frontend/src/lib/missingPageFallback.ts frontend/test/pagesRoot.test.ts Makefile
git commit -m "$(cat <<'EOF'
Add the pages-folder field check and fallback flag.

EOF
)"
```

---

### Task 2: Apply a pages folder

**Files:**
- Create: `backend/app/pages_root.py`
- Create: `backend/tests/test_config.py`
- Modify: `backend/app/main.py:1-10` and `backend/app/main.py:206-208`

**Interfaces:**
- Consumes: `get_pages_root()` from `backend/app/storage.py`
- Produces:

```python
class PagesRootError(Exception):
    status_code: int
    detail: str

class PagesRootBody(BaseModel):
    pages_root: str

def note_shell_pages_root() -> None: ...
def shell_overrides_file() -> bool: ...
def choose_folder_available() -> bool: ...
def dotenv_path() -> Path: ...
def config_payload() -> dict[str, str | bool]: ...
def apply_pages_root(raw: str) -> dict[str, str | bool]: ...

apply_lock: threading.Lock
```

`GET /config` returns `config_payload()`. `PUT /config/pages-root` takes `PagesRootBody` and returns `apply_pages_root`. `PagesRootError` becomes `HTTPException` with that status and detail.

- [ ] **Step 1: Write the failing test**

Create `backend/tests/test_config.py`:

```python
from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import pages_root
from app.main import app


PAGE = """---
id: "one"
title: "One"
parent: ""
---
Hi
"""


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    library = tmp_path / "library"
    library.mkdir()
    (library / "one.md").write_text(PAGE, encoding="utf-8")
    monkeypatch.setenv("WIT_PAGES_ROOT", str(library))
    env_file = tmp_path / "repo.env"
    env_file.write_text("WIT_CORS_ORIGINS=http://localhost:5173\n", encoding="utf-8")
    monkeypatch.setattr(pages_root, "dotenv_path", lambda: env_file)
    return TestClient(app)


def test_get_config_returns_the_resolved_root(
    client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(pages_root, "shell_overrides_file", lambda: True)
    response = client.get("/config")
    assert response.status_code == 200
    body = response.json()
    assert body["pages_root"] == str((tmp_path / "library").resolve())
    assert body["shell_overrides_file"] is True
    assert body["choose_folder"] is (sys.platform == "darwin")


def test_put_switches_to_a_directory_with_a_page(
    client: TestClient, tmp_path: Path
) -> None:
    other = tmp_path / "other"
    other.mkdir()
    (other / "one.md").write_text(PAGE, encoding="utf-8")
    response = client.put("/config/pages-root", json={"pages_root": str(other)})
    assert response.status_code == 200
    assert response.json()["pages_root"] == str(other.resolve())
    assert os.environ["WIT_PAGES_ROOT"] == str(other.resolve())
    env_text = (tmp_path / "repo.env").read_text(encoding="utf-8")
    assert "WIT_CORS_ORIGINS=http://localhost:5173" in env_text
    assert f"WIT_PAGES_ROOT='{other.resolve()}'" in env_text
    listed = client.get("/pages")
    assert listed.status_code == 200
    assert [page["id"] for page in listed.json()["pages"]] == ["one"]


def test_put_accepts_an_empty_directory(client: TestClient, tmp_path: Path) -> None:
    empty = tmp_path / "empty"
    empty.mkdir()
    response = client.put("/config/pages-root", json={"pages_root": str(empty)})
    assert response.status_code == 200
    listed = client.get("/pages")
    assert listed.status_code == 200
    assert listed.json()["pages"] == []


def test_put_resolves_a_relative_path(
    client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    (tmp_path / "rel").mkdir()
    monkeypatch.chdir(tmp_path)
    response = client.put("/config/pages-root", json={"pages_root": "rel"})
    assert response.status_code == 200
    assert response.json()["pages_root"] == str((tmp_path / "rel").resolve())


def test_put_expands_a_home_path(
    client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    home = tmp_path / "home"
    notes = home / "notes"
    notes.mkdir(parents=True)
    monkeypatch.setenv("HOME", str(home))
    response = client.put("/config/pages-root", json={"pages_root": "~/notes"})
    assert response.status_code == 200
    assert response.json()["pages_root"] == str(notes.resolve())


def test_put_rejects_blank_missing_and_file(
    client: TestClient, tmp_path: Path
) -> None:
    before = os.environ["WIT_PAGES_ROOT"]
    blank = client.put("/config/pages-root", json={"pages_root": "  "})
    assert blank.status_code == 400
    assert blank.json()["detail"] == "Enter a folder path."
    missing = client.put("/config/pages-root", json={"pages_root": str(tmp_path / "nope")})
    assert missing.status_code == 400
    assert missing.json()["detail"] == "That path is not a folder."
    a_file = tmp_path / "notes.txt"
    a_file.write_text("x", encoding="utf-8")
    filed = client.put("/config/pages-root", json={"pages_root": str(a_file)})
    assert filed.status_code == 400
    assert filed.json()["detail"] == "That path is not a folder."
    assert os.environ["WIT_PAGES_ROOT"] == before


def test_put_rejects_an_unlistable_directory(
    client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    blocked = tmp_path / "blocked"
    blocked.mkdir()
    before = os.environ["WIT_PAGES_ROOT"]

    def explode(path: Path) -> None:
        raise PermissionError(str(path))

    monkeypatch.setattr(pages_root, "list_directory", explode)
    response = client.put("/config/pages-root", json={"pages_root": str(blocked)})
    assert response.status_code == 400
    assert response.json()["detail"] == "Can't read that folder."
    assert os.environ["WIT_PAGES_ROOT"] == before


def test_put_same_path_does_not_write(client: TestClient, tmp_path: Path) -> None:
    env_file = tmp_path / "repo.env"
    before = env_file.read_text(encoding="utf-8")
    response = client.put(
        "/config/pages-root",
        json={"pages_root": os.environ["WIT_PAGES_ROOT"]},
    )
    assert response.status_code == 200
    assert response.json()["pages_root"] == str(Path(os.environ["WIT_PAGES_ROOT"]).resolve())
    assert env_file.read_text(encoding="utf-8") == before


def test_failed_write_leaves_the_process_path(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    before = os.environ["WIT_PAGES_ROOT"]

    def boom(*_args: object, **_kwargs: object) -> tuple[bool, str, str]:
        raise OSError("disk full")

    monkeypatch.setattr(pages_root, "set_key", boom)
    other = Path(before).parent / "fresh"
    other.mkdir()
    response = client.put("/config/pages-root", json={"pages_root": str(other)})
    assert response.status_code == 500
    assert "disk full" in response.json()["detail"]
    assert os.environ["WIT_PAGES_ROOT"] == before


def test_failed_process_update_restores_the_previous_key(
    client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    env_file = tmp_path / "repo.env"
    env_file.write_text("WIT_PAGES_ROOT=/previous\n", encoding="utf-8")
    before = os.environ["WIT_PAGES_ROOT"]

    def boom(_value: str) -> None:
        raise RuntimeError("environ refused")

    monkeypatch.setattr(pages_root, "set_process_pages_root", boom)
    other = tmp_path / "fresh"
    other.mkdir()
    response = client.put("/config/pages-root", json={"pages_root": str(other)})
    assert response.status_code == 500
    assert "environ refused" in response.json()["detail"]
    assert os.environ["WIT_PAGES_ROOT"] == before
    assert env_file.read_text(encoding="utf-8") == "WIT_PAGES_ROOT='/previous'\n"


def test_failed_process_update_removes_a_key_that_was_absent(
    client: TestClient, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    before = os.environ["WIT_PAGES_ROOT"]

    def boom(_value: str) -> None:
        raise RuntimeError("environ refused")

    monkeypatch.setattr(pages_root, "set_process_pages_root", boom)
    other = tmp_path / "fresh-absent"
    other.mkdir()
    response = client.put("/config/pages-root", json={"pages_root": str(other)})
    assert response.status_code == 500
    text = (tmp_path / "repo.env").read_text(encoding="utf-8")
    assert "WIT_PAGES_ROOT" not in text
    assert "WIT_CORS_ORIGINS=http://localhost:5173" in text
    assert os.environ["WIT_PAGES_ROOT"] == before


def test_second_apply_is_rejected(client: TestClient, tmp_path: Path) -> None:
    assert pages_root.apply_lock.acquire(blocking=False)
    try:
        other = tmp_path / "locked"
        other.mkdir()
        response = client.put("/config/pages-root", json={"pages_root": str(other)})
        assert response.status_code == 409
        assert response.json()["detail"] == "A folder change is already in progress."
    finally:
        pages_root.apply_lock.release()
```

- [ ] **Step 2: Run the test to verify it fails**

Run from the repo root:

```bash
.venv/bin/pytest backend/tests/test_config.py -v
```

Expected: FAIL. `PUT /config/pages-root` is missing, and `GET /config` has no `shell_overrides_file`.

- [ ] **Step 3: Write the module and the routes**

Create `backend/app/pages_root.py`:

```python
from __future__ import annotations

import os
import sys
import threading
from pathlib import Path

from dotenv import dotenv_values, set_key, unset_key
from pydantic import BaseModel

from app.storage import get_pages_root

KEY = "WIT_PAGES_ROOT"

_shell_overrides_pages_root = False
apply_lock = threading.Lock()


class PagesRootError(Exception):
    def __init__(self, status_code: int, detail: str) -> None:
        self.status_code = status_code
        self.detail = detail
        super().__init__(detail)


class PagesRootBody(BaseModel):
    pages_root: str


def note_shell_pages_root() -> None:
    global _shell_overrides_pages_root
    _shell_overrides_pages_root = KEY in os.environ


def shell_overrides_file() -> bool:
    return _shell_overrides_pages_root


def choose_folder_available() -> bool:
    return sys.platform == "darwin"


def repo_root() -> Path:
    return Path(__file__).resolve().parent.parent.parent


def dotenv_path() -> Path:
    return repo_root() / ".env"


def list_directory(path: Path) -> None:
    next(path.iterdir(), None)


def set_process_pages_root(value: str) -> None:
    os.environ[KEY] = value


def config_payload() -> dict[str, str | bool]:
    return {
        "pages_root": str(get_pages_root()),
        "shell_overrides_file": shell_overrides_file(),
        "choose_folder": choose_folder_available(),
    }


def _resolve_pages_root(raw: str) -> Path:
    stripped = raw.strip()
    if stripped == "":
        raise PagesRootError(400, "Enter a folder path.")
    return Path(stripped).expanduser().resolve()


def _require_readable_directory(path: Path) -> None:
    if not path.is_dir():
        raise PagesRootError(400, "That path is not a folder.")
    try:
        list_directory(path)
    except OSError as exc:
        raise PagesRootError(400, "Can't read that folder.") from exc


def _restore_key(env_file: Path, had_key: bool, old_value: str | None) -> None:
    if had_key:
        if old_value is None:
            raise PagesRootError(500, "could not restore .env: the previous value was empty")
        outcome = set_key(
            env_file,
            KEY,
            old_value,
            quote_mode="always",
            encoding="utf-8",
        )
        if not outcome[0]:
            raise PagesRootError(500, "could not restore .env")
        return
    outcome = unset_key(env_file, KEY, encoding="utf-8")
    if not outcome[0]:
        raise PagesRootError(500, "could not restore .env")


def _write_key(env_file: Path, value: str) -> None:
    try:
        outcome = set_key(
            env_file,
            KEY,
            value,
            quote_mode="always",
            encoding="utf-8",
        )
    except OSError as exc:
        raise PagesRootError(500, str(exc)) from exc
    if not outcome[0]:
        raise PagesRootError(500, "could not write .env")


def _apply_unlocked(raw: str, env_file: Path) -> dict[str, str | bool]:
    resolved = _resolve_pages_root(raw)
    _require_readable_directory(resolved)
    if resolved == get_pages_root():
        return config_payload()
    stored = str(resolved)
    current = dotenv_values(env_file)
    had_key = KEY in current
    old_value = current.get(KEY)
    _write_key(env_file, stored)
    try:
        set_process_pages_root(stored)
    except Exception as exc:
        try:
            _restore_key(env_file, had_key, old_value)
        except PagesRootError as restore_error:
            raise PagesRootError(
                500,
                f"{exc}; {restore_error.detail}",
            ) from exc
        raise PagesRootError(500, str(exc)) from exc
    return config_payload()


def apply_pages_root(raw: str) -> dict[str, str | bool]:
    if not apply_lock.acquire(blocking=False):
        raise PagesRootError(409, "A folder change is already in progress.")
    try:
        return _apply_unlocked(raw, dotenv_path())
    finally:
        apply_lock.release()
```

In `backend/app/main.py`, record the shell flag before `load_dotenv`. Replace the top of the file through the `load_dotenv` call with:

```python
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

from app.pages_root import note_shell_pages_root

# Repo-root `.env` (optional, gitignored). Does not override existing env vars.
# Record a shell WIT_PAGES_ROOT before load_dotenv fills one in.
_wit_root = Path(__file__).resolve().parent.parent.parent
note_shell_pages_root()
load_dotenv(_wit_root / ".env")
```

Import `HTTPException` is already there. Add:

```python
from app.pages_root import (
    PagesRootBody,
    PagesRootError,
    apply_pages_root,
    config_payload,
    note_shell_pages_root,
)
```

Keep a single import of `note_shell_pages_root` (the early import above). The later import block can import `PagesRootBody`, `PagesRootError`, `apply_pages_root`, and `config_payload` only.

Replace `config()`:

```python
@app.get("/config")
def config() -> dict[str, str | bool]:
    return config_payload()


@app.put("/config/pages-root")
def put_pages_root(body: PagesRootBody) -> dict[str, str | bool]:
    try:
        return apply_pages_root(body.pages_root)
    except PagesRootError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
```

- [ ] **Step 4: Run the test to verify it passes**

Run:

```bash
.venv/bin/pytest backend/tests/test_config.py -v
```

Expected: PASS. Every test in `test_config.py` passes.

`test_failed_process_update_restores_the_previous_key` expects the restored line to be `WIT_PAGES_ROOT='/previous'`. `set_key` with `quote_mode="always"` writes that. If the installed dotenv writes a trailing newline only, the assertion above already includes the newline as the whole file.

- [ ] **Step 5: Hand the human the commit**

Do not run these.

```bash
git add backend/app/pages_root.py backend/app/main.py backend/tests/test_config.py
git commit -m "$(cat <<'EOF'
Switch the pages folder from the running server.

EOF
)"
```

---

### Task 3: Folder dialog

**Files:**
- Modify: `backend/app/pages_root.py`
- Modify: `backend/app/main.py` (`PUT` handler's neighbor)
- Modify: `backend/tests/test_config.py`

**Interfaces:**
- Consumes: `PagesRootError`, `get_pages_root`, `choose_folder_available`
- Produces:

```python
def choose_folder_script(default_location: Path | None) -> str: ...
def interpret_osascript(returncode: int, stdout: str, stderr: str) -> str | None: ...
def choose_folder_opener(default_location: Path | None) -> str | None: ...
def choose_pages_folder() -> str | None: ...

dialog_lock: threading.Lock
```

`POST /config/choose-folder` returns `{"pages_root": "<absolute>"}`, or a 204 with an empty body when the opener returns `None`. `PagesRootError` maps to `HTTPException` the same way as the put route. `choose_folder_opener` is the only function that runs `osascript`.

- [ ] **Step 1: Write the failing tests**

Append to `backend/tests/test_config.py`:

```python
def test_choose_folder_script_includes_the_current_directory(tmp_path: Path) -> None:
    folder = tmp_path / "library"
    folder.mkdir()
    script = pages_root.choose_folder_script(folder)
    assert 'prompt "Select the pages folder"' in script
    assert f'POSIX file "{folder}"' in script
    assert script.startswith("POSIX path of (choose folder ")


def test_choose_folder_script_omits_a_missing_default(tmp_path: Path) -> None:
    script = pages_root.choose_folder_script(tmp_path / "missing")
    assert "default location" not in script


def test_interpret_osascript_distinguishes_cancel_from_failure() -> None:
    assert pages_root.interpret_osascript(0, "/tmp/chosen/\n", "") == "/tmp/chosen/"
    assert (
        pages_root.interpret_osascript(1, "", "User canceled. (-128)")
        is None
    )
    with pytest.raises(pages_root.PagesRootError) as raised:
        pages_root.interpret_osascript(1, "", "syntax error")
    assert raised.value.status_code == 500
    assert raised.value.detail == "syntax error"


def test_post_choose_folder_returns_a_path_without_applying(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    before = os.environ["WIT_PAGES_ROOT"]
    monkeypatch.setattr(pages_root, "choose_folder_available", lambda: True)
    monkeypatch.setattr(
        pages_root,
        "choose_folder_opener",
        lambda _default: "/tmp/chosen/",
    )
    response = client.post("/config/choose-folder")
    assert response.status_code == 200
    assert response.json()["pages_root"] == str(Path("/tmp/chosen/").resolve())
    assert os.environ["WIT_PAGES_ROOT"] == before


def test_post_choose_folder_cancel_is_empty(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(pages_root, "choose_folder_available", lambda: True)
    monkeypatch.setattr(pages_root, "choose_folder_opener", lambda _default: None)
    response = client.post("/config/choose-folder")
    assert response.status_code == 204
    assert response.content == b""


def test_post_choose_folder_failure_uses_the_opener_error(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def boom(_default: Path | None) -> str:
        raise pages_root.PagesRootError(500, "osascript broke")

    monkeypatch.setattr(pages_root, "choose_folder_available", lambda: True)
    monkeypatch.setattr(pages_root, "choose_folder_opener", boom)
    response = client.post("/config/choose-folder")
    assert response.status_code == 500
    assert response.json()["detail"] == "osascript broke"


def test_second_folder_dialog_is_rejected(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(pages_root, "choose_folder_available", lambda: True)
    assert pages_root.dialog_lock.acquire(blocking=False)
    try:
        response = client.post("/config/choose-folder")
        assert response.status_code == 409
        assert response.json()["detail"] == "A folder dialog is already open."
    finally:
        pages_root.dialog_lock.release()


def test_choose_folder_is_unavailable_off_macos(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(pages_root, "choose_folder_available", lambda: False)
    response = client.post("/config/choose-folder")
    assert response.status_code == 501
    assert response.json()["detail"] == "The folder dialog is only available on macOS."
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```bash
.venv/bin/pytest backend/tests/test_config.py -v
```

Expected: FAIL. `choose_folder_script` and `POST /config/choose-folder` do not exist.

- [ ] **Step 3: Implement the dialog**

Add to `backend/app/pages_root.py`:

```python
import subprocess

dialog_lock = threading.Lock()


def applescript_string(value: str) -> str:
    escaped = value.replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


def choose_folder_script(default_location: Path | None) -> str:
    prompt = applescript_string("Select the pages folder")
    if default_location is not None and default_location.is_dir():
        location = applescript_string(str(default_location))
        return (
            f"POSIX path of (choose folder with prompt {prompt} "
            f"default location POSIX file {location})"
        )
    return f"POSIX path of (choose folder with prompt {prompt})"


def interpret_osascript(returncode: int, stdout: str, stderr: str) -> str | None:
    if returncode == 0:
        return stdout.strip()
    if returncode == 1 and "User canceled" in stderr:
        return None
    detail = stderr.strip() or "The folder dialog failed."
    raise PagesRootError(500, detail)


def choose_folder_opener(default_location: Path | None) -> str | None:
    try:
        completed = subprocess.run(
            ["osascript", "-e", choose_folder_script(default_location)],
            capture_output=True,
            text=True,
        )
    except OSError as exc:
        raise PagesRootError(500, str(exc)) from exc
    return interpret_osascript(completed.returncode, completed.stdout, completed.stderr)


def choose_pages_folder() -> str | None:
    if not choose_folder_available():
        raise PagesRootError(501, "The folder dialog is only available on macOS.")
    if not dialog_lock.acquire(blocking=False):
        raise PagesRootError(409, "A folder dialog is already open.")
    try:
        current = get_pages_root()
        default = current if current.is_dir() else None
        try:
            chosen = choose_folder_opener(default)
        except PagesRootError:
            raise
        except Exception as exc:
            raise PagesRootError(500, str(exc)) from exc
        if chosen is None:
            return None
        return str(Path(chosen).expanduser().resolve())
    finally:
        dialog_lock.release()
```

`choose_folder_opener` is the only function that calls `subprocess` or `osascript`.

In `backend/app/main.py`, import `Response` from `fastapi.responses` and `choose_pages_folder` from `app.pages_root`. Add:

```python
@app.post("/config/choose-folder")
def post_choose_folder() -> Response | dict[str, str]:
    try:
        chosen = choose_pages_folder()
    except PagesRootError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
    if chosen is None:
        return Response(status_code=204)
    return {"pages_root": chosen}
```

- [ ] **Step 4: Run the test to verify it passes**

Run:

```bash
.venv/bin/pytest backend/tests/test_config.py -v
```

Expected: PASS. The Task 2 tests still pass.

- [ ] **Step 5: Hand the human the commit**

Do not run these.

```bash
git add backend/app/pages_root.py backend/app/main.py backend/tests/test_config.py
git commit -m "$(cat <<'EOF'
Open the system folder dialog without changing the pages folder.

EOF
)"
```

---

### Task 4: Close the open page

**Files:**
- Modify: `frontend/src/hooks/usePageNavigation.ts:102-151` and the return at `237-244`

**Interfaces:**
- Consumes: `missingPageFallbackSuppressed(suppressAutoOpen: boolean): boolean`
- Produces: `closePage(): void` on the object returned by `usePageNavigation`

- [ ] **Step 1: Wire the flag into the hook**

The predicate test from Task 1 already covers the rule. This step calls it from the effect that exists today.

Inside `usePageNavigation`, add a ref next to `currentIdRef`:

```ts
const suppressAutoOpenRef = useRef(false)
```

In `commit`, clear the flag only for a real page, before the existing `writeLastLocation` call:

```ts
if (pageId) {
  suppressAutoOpenRef.current = false
  writeLastLocation({ witPageId: pageId })
}
```

Import `missingPageFallbackSuppressed` from `../lib/missingPageFallback`. At the start of the missing-page effect, after the `pagesReady` return:

```ts
if (missingPageFallbackSuppressed(suppressAutoOpenRef.current)) {
  return
}
```

Leave the stale-list check (`pages === pagesAtNavRef.current`) in place under that return.

Add `closePage` next to `replace`:

```ts
const closePage = useCallback(() => {
  suppressAutoOpenRef.current = true
  window.localStorage.removeItem(LAST_LOCATION_KEY)
  replace(null)
}, [replace])
```

`replace(null)` already drops the `page` query. Setting the ref before `replace` matters because `commit(null)` does not clear the ref. Add `closePage` to the returned object.

- [ ] **Step 2: Typecheck**

Run from `frontend/`:

```bash
npx tsc -b --pretty false
```

Expected: exit 0.

- [ ] **Step 3: Hand the human the commit**

Do not run these.

```bash
git add frontend/src/hooks/usePageNavigation.ts
git commit -m "$(cat <<'EOF'
Close the open page without falling back to the first one.

EOF
)"
```

---

### Task 5: Replace the page list

**Files:**
- Modify: `frontend/src/hooks/usePages.ts`

**Interfaces:**
- Consumes: `fetchPages()` from `frontend/src/api.ts`
- Produces: `replacePages(): Promise<void>` beside the existing `refresh`

- [ ] **Step 1: Add `replacePages`**

Keep `refresh` as it is, including the `loading` flag and the way a failure leaves the previous `data` in place.

Add:

```ts
const replacePages = useCallback(async () => {
  try {
    const payload = await fetchPages()
    setData(payload)
    setError(null)
  } catch (e) {
    setData({ pages: [], tags_index: {}, duplicate_warnings: [] })
    setError(e instanceof Error ? e.message : 'Failed to load pages')
  }
}, [])
```

Return `replacePages` next to `refresh`.

- [ ] **Step 2: Typecheck**

Run from `frontend/`:

```bash
npx tsc -b --pretty false
```

Expected: exit 0.

- [ ] **Step 3: Hand the human the commit**

Do not run these.

```bash
git add frontend/src/hooks/usePages.ts
git commit -m "$(cat <<'EOF'
Replace the page list when the pages folder changes.

EOF
)"
```

---

### Task 6: Config client

**Files:**
- Modify: `frontend/src/api.ts`

**Interfaces:**
- Consumes: nothing new
- Produces:

```ts
export type PagesRootConfig = {
  pages_root: string
  shell_overrides_file: boolean
  choose_folder: boolean
}

export function fetchPagesRoot(): Promise<PagesRootConfig>
export function putPagesRoot(pagesRoot: string): Promise<PagesRootConfig>
export function choosePagesFolder(): Promise<string | null>
```

`choosePagesFolder` returns `null` on 204. Failures throw `Error` whose message is the JSON `detail` string when the body has one.

- [ ] **Step 1: Add the client**

In `frontend/src/api.ts`:

```ts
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
```

- [ ] **Step 2: Typecheck**

Run from `frontend/`:

```bash
npx tsc -b --pretty false
```

Expected: exit 0.

- [ ] **Step 3: Hand the human the commit**

Do not run these.

```bash
git add frontend/src/api.ts
git commit -m "$(cat <<'EOF'
Call the pages-folder config endpoints.

EOF
)"
```

---

### Task 7: File-view bar

**Files:**
- Create: `frontend/src/components/PagesRootBar.tsx`
- Modify: `frontend/src/components/ColumnTree.tsx`
- Modify: `frontend/src/App.tsx:148-160` and `576-590`
- Modify: `frontend/src/index.css` (`.wit-column-tree .wit-page-search` at line 1738, and a new bar block)

**Interfaces:**
- Consumes: `pagesRootFieldError`, `fetchPagesRoot`, `putPagesRoot`, `choosePagesFolder`, `PagesRootConfig`, `closePage()`, `replacePages()`
- Produces:

```ts
type PagesRootBarProps = {
  changeDisabled: boolean
  onChanged: () => void | Promise<void>
}
export function PagesRootBar(props: PagesRootBarProps): JSX.Element
```

`ColumnTree` gains `changeDisabled: boolean` and `onPagesRootChanged: () => void | Promise<void>`.

- [ ] **Step 1: Add the bar**

Create `frontend/src/components/PagesRootBar.tsx`:

```tsx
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
        className="wit-rename-dialog"
        open={dialogOpen}
        aria-labelledby="wit-pages-root-title"
        onCancel={(event) => {
          event.preventDefault()
          closeDialog()
        }}
      >
        {dialogOpen && config ? (
          <>
            <header>
              <strong id="wit-pages-root-title">Read pages from this folder?</strong>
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
                Use this folder
              </button>
            </div>
          </>
        ) : null}
      </dialog>
    </div>
  )
}
```

In `frontend/src/components/ColumnTree.tsx`, add the two props and render the bar, the tree, then search:

```tsx
import { PageSearch } from "./PageSearch";
import { PagesRootBar } from "./PagesRootBar";
import { SidebarTree } from "./SidebarTree";
import type { PageMeta } from "../types";

type Props = {
  pages: PageMeta[];
  selectedId: string | null;
  unsavedPageId: string | null;
  changeDisabled: boolean;
  onPagesRootChanged: () => void | Promise<void>;
  onSelect: (id: string) => void;
  onOpen: (id: string) => void;
  onStructureChange: () => void | Promise<void>;
  onPageCreated: (id: string) => void;
  onPageRenamed: (previousId: string, nextId: string) => void;
  onPageDeleted: (deletedId: string) => void;
};

export function ColumnTree({
  pages,
  selectedId,
  unsavedPageId,
  changeDisabled,
  onPagesRootChanged,
  onSelect,
  onOpen,
  onStructureChange,
  onPageCreated,
  onPageRenamed,
  onPageDeleted,
}: Props) {
  return (
    <div className="wit-column-tree">
      <PagesRootBar
        changeDisabled={changeDisabled}
        onChanged={onPagesRootChanged}
      />
      <SidebarTree
        pages={pages}
        selectedId={selectedId}
        onSelect={onSelect}
        onOpen={onOpen}
        onStructureChange={onStructureChange}
        onPageCreated={onPageCreated}
        onPageRenamed={onPageRenamed}
        onPageDeleted={onPageDeleted}
        unsavedPageId={unsavedPageId}
      />
      <PageSearch pages={pages} onSelect={onSelect} />
    </div>
  );
}
```

In `App.tsx`, take `closePage` from `usePageNavigation` and `replacePages` from `usePages`. Add:

```tsx
const handlePagesRootChanged = useCallback(() => {
  closePage();
  setTreeSelectionId(null);
  return replacePages();
}, [closePage, replacePages]);
```

Pass these to `ColumnTree`:

```tsx
changeDisabled={editorHeader.dirty}
onPagesRootChanged={handlePagesRootChanged}
```

Do not render `PagesRootBar` anywhere except `ColumnTree`.

In `frontend/src/index.css`, change the tree search margin from `margin: 0 0 0.75rem` to `margin: 0.75rem 0 0`, and add:

```css
.wit-column-tree .wit-page-search-results {
  top: auto;
  bottom: calc(100% + 6px);
}

.wit-pages-root {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.35rem;
  margin-bottom: 0.75rem;
  min-width: 0;
}

.wit-pages-root-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  min-width: 0;
}

.wit-pages-root-label,
.wit-pages-root-kicker {
  flex: 0 0 auto;
  margin: 0;
  font-size: 0.72rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--pico-muted-color);
}

.wit-pages-root-path {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  font-family: var(--wit-font-code);
  font-size: 0.78rem;
}

.wit-pages-root-path-start {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wit-pages-root-path-end {
  flex: 0 0 auto;
  white-space: nowrap;
}

.wit-pages-root-hint {
  margin: 0;
  font-size: 0.82rem;
}

.wit-pages-root-now,
.wit-pages-root-field {
  display: block;
  width: 100%;
  font-family: var(--wit-font-code);
}

.wit-pages-root-row button {
  flex: 0 0 auto;
  margin-bottom: 0;
  padding: 0.35rem 0.65rem;
  font-size: 0.85rem;
}
```

- [ ] **Step 2: Typecheck**

Run from `frontend/`:

```bash
npx tsc -b --pretty false
```

Expected: exit 0.

- [ ] **Step 3: Check the file view by hand**

With `make dev` running:

- The page column has no folder bar and no search under the editor.
- The file column is path, New page, tree, then search. Search results open upward. ⌘K still focuses `#wit-page-search-input`.
- A long path keeps its start and last segment, and the tooltip is the full path.
- While the open page is dirty, Change is disabled and the save sentence is visible.
- Change opens one dialog. Escape and Keep this folder do nothing to the folder. Use this folder on the same path only closes the dialog.
- Browse on macOS fills the field and does not reload the tree. Cancel leaves the field.
- A missing path stays in the dialog with `That path is not a folder.` The old tree stays.
- A different existing folder closes the dialog, clears the selection, stays on the tree, and lists that folder. The open page is not the first page of the new folder.
- The repo `.env` contains the new absolute `WIT_PAGES_ROOT`, and the other lines are still there.

- [ ] **Step 4: Hand the human the commit**

Do not run these.

```bash
git add frontend/src/components/PagesRootBar.tsx frontend/src/components/ColumnTree.tsx frontend/src/App.tsx frontend/src/index.css
git commit -m "$(cat <<'EOF'
Show the pages folder on the file view.

EOF
)"
```

---

### Task 8: Docs

**Files:**
- Modify: `README.md` (after the example `.env` block, before `## More docs`)
- Modify: `RUNBOOK.md` (after the CORS default paragraph in Configuration, before `## Make targets`)

**Interfaces:**
- Consumes: nothing
- Produces: the spec sentence in both Configuration sections. The hand-edit instructions stay.

- [ ] **Step 1: Add the sentence**

In both files, add this paragraph. Do not remove the existing "edit `.env` and start or reload `make dev`" sentences.

```markdown
The file view can switch this folder for the running server and writes `WIT_PAGES_ROOT`. A shell export of `WIT_PAGES_ROOT` still wins the next time wit starts.
```

- [ ] **Step 2: Hand the human the commit**

Do not run these.

```bash
git add README.md RUNBOOK.md
git commit -m "$(cat <<'EOF'
Document changing the pages folder from the file view.

EOF
)"
```

---

## Plan self-review

Spec coverage: the column, the dialog, the dirty gate, config failure, browse, shell warning, blank check, same-path no-op, `closePage`, `replacePages`, the server write and restore, the folder dialog, the tests, and the two doc sentences each have a task above.

`choose_folder` is asserted with `sys.platform == "darwin"`. The names `pagesRootFieldError`, `missingPageFallbackSuppressed`, `replacePages`, `closePage`, `apply_pages_root`, `choose_pages_folder`, and `PagesRootError` are the same in every task.
