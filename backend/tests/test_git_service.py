import subprocess

from services import git_service


def fake_git(stdout, returncode=0):
    def run(*args, **kwargs):
        return subprocess.CompletedProcess(args, returncode, stdout=stdout, stderr="")

    return run


def test_clean_tree(monkeypatch):
    monkeypatch.setattr(subprocess, "run", fake_git("## main...origin/main\n"))

    reply = git_service.get_git_status()

    assert "Branch: main...origin/main" in reply
    assert "Working tree clean" in reply


def test_changed_files_are_listed(monkeypatch):
    output = "## main...origin/main\n M frontend/src/App.tsx\n?? notes.txt\n"
    monkeypatch.setattr(subprocess, "run", fake_git(output))

    reply = git_service.get_git_status()

    assert "Changed files (2):" in reply
    assert " M frontend/src/App.tsx" in reply
    assert "?? notes.txt" in reply


def test_git_error_is_reported_politely(monkeypatch):
    monkeypatch.setattr(subprocess, "run", fake_git("", returncode=128))

    assert git_service.get_git_status() == "Could not read the Git status."


def test_missing_git_is_reported_politely(monkeypatch):
    def run(*args, **kwargs):
        raise FileNotFoundError

    monkeypatch.setattr(subprocess, "run", run)

    assert "not installed" in git_service.get_git_status()