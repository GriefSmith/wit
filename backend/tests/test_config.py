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
