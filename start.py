"""Start Bridge with one command:  python start.py

Sets up everything inside this folder the first time, builds the app if it has
changed, starts the server and opens the browser. Needs Python 3.11 or newer
and Node.js 20.19 or newer. Nothing is installed outside this folder.
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import threading
import time
import urllib.request
import venv
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VENV = ROOT / ".venv"
PYTHON = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
WEB = ROOT / "web"


def run(*command: str, cwd: Path = ROOT) -> None:
    if subprocess.run(command, cwd=cwd).returncode != 0:
        sys.exit(f"\nThis step did not finish: {' '.join(command)}\nThe lines above say why.")


def newest(folder: Path, *names: str) -> float:
    files = [f for f in folder.rglob("*") if f.is_file()] + [WEB / name for name in names]
    return max(f.stat().st_mtime for f in files)


def prepare() -> None:
    if sys.version_info < (3, 11):
        sys.exit(f"Bridge needs Python 3.11 or newer. This is {sys.version.split()[0]}.")
    stamp = VENV / "bridge-ready"
    project = ROOT / "server" / "pyproject.toml"
    if not stamp.exists() or stamp.stat().st_mtime < project.stat().st_mtime:
        print("Setting up Python packages. This happens once.")
        if not PYTHON.exists():
            venv.create(VENV, with_pip=True)
        run(str(PYTHON), "-m", "pip", "install", "--quiet", "-e", str(ROOT / "server"))
        probe = subprocess.run([str(PYTHON), "-c", "import app.main"], cwd=ROOT / "server", capture_output=True, text=True)
        if probe.returncode != 0:
            # Windows refuses long file paths unless it is set to allow them, so a folder nested deep can break a package.
            sys.exit(
                "\nBridge installed its packages, but they cannot be loaded from this folder.\n"
                "On Windows this usually means the folder path is too long. Move the bridge-ghci folder\n"
                "to a short path, such as C:\\bridge, then run python start.py again.\n"
                f"The error was: {probe.stderr.strip().splitlines()[-1] if probe.stderr.strip() else 'unknown'}"
            )
        stamp.touch()

    built = WEB / "dist" / "sw.js"
    source = max(newest(WEB / "src"), newest(WEB / "public", "package.json", "index.html", "vite.config.ts"))
    if not built.exists() or built.stat().st_mtime < source:
        npm = shutil.which("npm")
        if not npm:
            sys.exit("Bridge needs Node.js 20.19 or newer to build the app. Get it from nodejs.org, then run this again.")
        if not (WEB / "node_modules").exists():
            print("Getting the web packages. This happens once.")
            run(npm, "ci", "--no-fund", "--no-audit", cwd=WEB)
        run(npm, "run", "build", cwd=WEB)


def read_settings() -> None:
    """Load .env without another package. Real environment variables win."""
    file = ROOT / ".env"
    if not file.exists():
        return
    for line in file.read_text("utf-8").splitlines():
        name, found, value = line.partition("=")
        if found and not name.strip().startswith("#") and value.strip():
            os.environ.setdefault(name.strip(), value.strip().strip("\"'"))


def open_when_ready(address: str) -> None:
    for _ in range(120):
        try:
            urllib.request.urlopen(f"{address}/api/health", timeout=1).close()
        except OSError:
            time.sleep(0.5)
        else:
            print(f"\nBridge is open at {address}\nPress Ctrl+C to stop.\n")
            webbrowser.open(address)
            return


def main() -> None:
    options = argparse.ArgumentParser(description="Start Bridge.")
    options.add_argument("--port", type=int, default=8000)
    options.add_argument("--share", action="store_true", help="let phones on the same Wi-Fi open it")
    options.add_argument("--no-browser", action="store_true")
    chosen = options.parse_args()
    prepare()
    read_settings()
    if not chosen.no_browser:
        threading.Thread(target=open_when_ready, args=(f"http://localhost:{chosen.port}",), daemon=True).start()
    host = "0.0.0.0" if chosen.share else "127.0.0.1"  # noqa: S104
    command = [str(PYTHON), "-m", "uvicorn", "--factory", "app.main:create_app", "--host", host, "--port", str(chosen.port), "--log-level", "warning"]
    try:
        sys.exit(subprocess.run(command, cwd=ROOT / "server").returncode)
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
