from __future__ import annotations

import os
import subprocess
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
