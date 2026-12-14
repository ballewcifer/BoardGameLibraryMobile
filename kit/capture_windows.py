"""Screenshot the Windows desktop app on the demo library.

    python capture_windows.py [git-ref]      (default: the newest desktop-v* tag)

Runs a copy of that release in a temporary "bgl_smoke" folder, so the real
library is never opened. Pictures go to out/windows/. The window pops up and
clicks through by itself for about half a minute; leave the mouse alone.
"""
import io
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

KIT = Path(__file__).resolve().parent
REPO = Path.home() / "Documents" / "GitHub" / "BoardGameLibrary"
SOURCE = os.environ.get("BGL_SOURCE")   # a plain copy of the app, used on the Mac build machine
OUT = KIT / "out" / ("macos" if sys.platform == "darwin" else "windows")


def git(*args: str) -> bytes:
    return subprocess.run(["git", "-C", str(REPO), *args], check=True, capture_output=True).stdout


def main() -> None:
    ref = SOURCE or (sys.argv[1] if len(sys.argv) > 1 else
                     git("tag", "--list", "desktop-v*", "--sort=-v:refname").decode().split()[0])
    work = Path(tempfile.gettempdir()) / "bgl_smoke" / "shots"
    assert "bgl_smoke" in str(work)
    shutil.rmtree(work, ignore_errors=True)
    if SOURCE:
        shutil.copytree(SOURCE, work)
    else:
        work.mkdir(parents=True)
        tarfile.open(fileobj=io.BytesIO(git("archive", ref))).extractall(work, filter="data")
    shutil.copyfile(KIT / "demo" / "library.db", work / "library.db")
    shutil.copytree(KIT / "demo" / "images", work / "images")
    shutil.copyfile(KIT / "windows_driver.py", work / "windows_driver.py")
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.png"):
        old.unlink()
    print("capturing", ref)
    subprocess.run([sys.executable, "-B", "windows_driver.py", str(OUT)], cwd=work, check=True, timeout=240)
    for f in sorted(OUT.glob("*.png")):
        print(" ", f.name)


if __name__ == "__main__":
    main()
