"""Drives the desktop app from inside and saves a picture of each screen.
Run by capture_windows.py from a throwaway copy of the app; not on its own."""
import ctypes
import importlib.machinery
import importlib.util
import json
import os
import subprocess
import sys
import traceback
from ctypes import wintypes
from pathlib import Path

HERE = Path(__file__).resolve().parent
assert "bgl_smoke" in str(HERE), "only ever run this on the throwaway copy"
OUT = Path(sys.argv[1])

MAC = sys.platform == "darwin"
if not MAC:
    ctypes.windll.shcore.SetProcessDpiAwareness(2)
(HERE / "settings.json").write_text(json.dumps({
    "welcome_shown": True, "bgg_username": "", "ui_theme": "Classic Navy", "view_mode": "cards", "card_size": "sm"}), encoding="utf-8")

sys.path.insert(0, str(HERE))
loader = importlib.machinery.SourceFileLoader("bgl_app", str(HERE / "app.pyw"))
module = importlib.util.module_from_spec(importlib.util.spec_from_loader("bgl_app", loader))
sys.modules["bgl_app"] = module
loader.exec_module(module)

import db                      # noqa: E402  (the copy's own modules)
import paths                   # noqa: E402
import tkinter as tk           # noqa: E402
from PIL import Image          # noqa: E402

assert "bgl_smoke" in str(paths.DB_PATH)
app = module.App()
BASE = 253344                  # Cthulhu: Death May Die, which has expansions


if not MAC:
    user32, gdi32 = ctypes.windll.user32, ctypes.windll.gdi32
    for fn, res, args in (
            (user32.GetAncestor, wintypes.HWND, [wintypes.HWND, wintypes.UINT]),
            (user32.GetWindowRect, wintypes.BOOL, [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]),
            (user32.GetWindowDC, wintypes.HDC, [wintypes.HWND]),
            (user32.ReleaseDC, ctypes.c_int, [wintypes.HWND, wintypes.HDC]),
            (user32.PrintWindow, wintypes.BOOL, [wintypes.HWND, wintypes.HDC, wintypes.UINT]),
            (gdi32.CreateCompatibleDC, wintypes.HDC, [wintypes.HDC]),
            (gdi32.CreateCompatibleBitmap, wintypes.HBITMAP, [wintypes.HDC, ctypes.c_int, ctypes.c_int]),
            (gdi32.SelectObject, wintypes.HGDIOBJ, [wintypes.HDC, wintypes.HGDIOBJ]),
            (gdi32.DeleteObject, wintypes.BOOL, [wintypes.HGDIOBJ]),
            (gdi32.DeleteDC, wintypes.BOOL, [wintypes.HDC]),
            (gdi32.GetDIBits, ctypes.c_int, [wintypes.HDC, wintypes.HBITMAP, wintypes.UINT, wintypes.UINT,
                                             ctypes.c_void_p, ctypes.c_void_p, wintypes.UINT])):
        fn.restype, fn.argtypes = res, args


    class BITMAPINFOHEADER(ctypes.Structure):
        _fields_ = [("biSize", wintypes.DWORD), ("biWidth", wintypes.LONG), ("biHeight", wintypes.LONG),
                    ("biPlanes", wintypes.WORD), ("biBitCount", wintypes.WORD), ("biCompression", wintypes.DWORD),
                    ("biSizeImage", wintypes.DWORD), ("biXPelsPerMeter", wintypes.LONG),
                    ("biYPelsPerMeter", wintypes.LONG), ("biClrUsed", wintypes.DWORD), ("biClrImportant", wintypes.DWORD)]


def window_picture(win):
    """The window's own pixels, drawn by the window itself, so nothing lying on
    top of it (notifications, tooltips, other apps) can get into the picture.
    On a Mac (only run on a clean build machine) it is a screen-region grab."""
    if MAC:
        bar = 28                                   # title bar height
        x, y = win.winfo_rootx(), max(win.winfo_rooty() - bar, 0)
        shot = OUT / "_window.png"
        subprocess.run(["screencapture", "-x", "-R", f"{x},{y},{win.winfo_width()},{win.winfo_height() + bar}", str(shot)],
                       check=True)
        image = Image.open(shot).convert("RGB")
        image.load()
        shot.unlink()
        return image
    hwnd = user32.GetAncestor(win.winfo_id(), 2)
    outer, seen = wintypes.RECT(), wintypes.RECT()
    user32.GetWindowRect(hwnd, ctypes.byref(outer))
    ctypes.windll.dwmapi.DwmGetWindowAttribute(hwnd, 9, ctypes.byref(seen), ctypes.sizeof(seen))
    w, h = outer.right - outer.left, outer.bottom - outer.top
    screen = user32.GetWindowDC(hwnd)
    memory = gdi32.CreateCompatibleDC(screen)
    bitmap = gdi32.CreateCompatibleBitmap(screen, w, h)
    previous = gdi32.SelectObject(memory, bitmap)
    ok = user32.PrintWindow(hwnd, memory, 2)          # 2 = PW_RENDERFULLCONTENT
    gdi32.SelectObject(memory, previous)
    info = BITMAPINFOHEADER(ctypes.sizeof(BITMAPINFOHEADER), w, -h, 1, 32, 0, 0, 0, 0, 0, 0)
    pixels = ctypes.create_string_buffer(w * h * 4)
    gdi32.GetDIBits(memory, bitmap, 0, h, pixels, ctypes.byref(info), 0)
    gdi32.DeleteObject(bitmap)
    gdi32.DeleteDC(memory)
    user32.ReleaseDC(hwnd, screen)
    assert ok, "PrintWindow failed"
    image = Image.frombuffer("RGB", (w, h), pixels, "raw", "BGRX", 0, 1)
    return image.crop((seen.left - outer.left, seen.top - outer.top,       # drop the invisible border
                       seen.right - outer.left, seen.bottom - outer.top))


def snap(name, win):
    win.lift()
    win.focus_force()
    for _ in range(12):
        app.update()
        app.after(100)
    picture = window_picture(win)
    over = win.winfo_rooty() + win.winfo_height() - (app.winfo_screenheight() - 60)
    if over > 0:          # parts below the screen edge are not drawn: slide the window up and take those too
        x, y = win.winfo_x(), win.winfo_y()
        win.geometry(f"+{x}+{y - over - 20}")
        for _ in range(8):
            app.update()
            app.after(100)
        lower = window_picture(win)
        cut = picture.height // 2
        picture.paste(lower.crop((0, cut, lower.width, lower.height)), (0, cut))
    picture.save(OUT / f"{name}.png")


def dialogs():
    return [w for w in app.winfo_children() if isinstance(w, tk.Toplevel) and w.winfo_viewable()]


def game(bgg_id):
    with db.connect() as c:
        return db.get_game(c, bgg_id)


def tab(frame_widget, pane=None):
    def go():
        app.nb.select(frame_widget)
        if pane:
            app._show_plays_pane(pane)
    return go


def show_all(win):
    """Make a dialog with a scrolling picture (the recap card) tall enough to
    show all of it, even if that is taller than the screen."""
    todo = list(win.winfo_children())
    while todo:
        w = todo.pop()
        todo += w.winfo_children()
        if isinstance(w, tk.Canvas) and w.cget("scrollregion"):
            extra = int(float(w.cget("scrollregion").split()[3])) - w.winfo_height()
            if extra > 0:
                width, height = win.winfo_width(), win.winfo_height() + extra + 8
                win.maxsize(width + 400, height + 400)
                win.geometry(f"{width}x{height}+60+0")
                app.update()
                print(f"recap: card needs {extra}px more; window now {win.winfo_height()}px, "
                      f"picture area {w.winfo_height()} of {w.cget('scrollregion').split()[3]}")


def dialog_shot(name, opener, size=None):
    """Open a dialog, photograph it and close it. Some dialogs block until
    closed, so the camera is booked before the dialog is opened."""
    done = tk.BooleanVar(app, False)

    def shoot():
        try:
            found = dialogs()
            if not found:
                print("no dialog for", name)
                return
            win = found[-1]
            if size:
                sc = app._ui_scale
                win.geometry(f"{round(size[0] * sc)}x{min(round(size[1] * sc), app.winfo_screenheight() - 80)}+60+10")
                app.update()
            if name.startswith("07"):
                show_all(win)
            snap(name, win)
            win.destroy()
        finally:
            done.set(True)

    app.after(2500, shoot)
    opener()
    if not done.get():
        app.wait_variable(done)


def run():
    try:
        sc = app._ui_scale
        app.geometry(f"{min(round((1600 if MAC else 1280) * sc), app.winfo_screenwidth() - 40)}x"
                     f"{min(round(760 * sc), app.winfo_screenheight() - 90)}+10+10")
        maximized = not MAC and os.environ.get("BGL_MAXIMIZE") == "1"
        if maximized:
            app.state("zoomed")
            app.update()
        lending = app.nb.tab(app.history_tab, "text").lower()
        for name, go in (("01-dashboard", tab(app.dashboard_tab)), ("02-games", tab(app.games_tab)),
                         ("04-play-log", tab(app.plays_tab, "log")), ("05-leaderboard", tab(app.plays_tab, "leaderboard")),
                         ("06-stats-h-index", tab(app.plays_tab, "stats")), (f"08-{lending}", tab(app.history_tab)),
                         ("09-friends", tab(app.members_tab))):
            go()
            app.update()
            if maximized and name in ("01-dashboard", "02-games"):    # full width, taller than the screen
                app.state("normal")
                app.maxsize(app.winfo_screenwidth() + 400, app.winfo_screenheight() + 600)
                app.geometry(f"{app.winfo_screenwidth()}x{1300 if name == '02-games' else 1330}+-9+0")
                snap(name, app)
                app.state("zoomed")
                app.update()
            elif name in ("01-dashboard", "02-games") and not maximized:   # taller: two rows of cards, unclipped lists
                width, height = app.winfo_width(), app.winfo_height()
                app.maxsize(width + 400, round(1100 * sc) + 400)
                app.geometry(f"{width}x{round((985 if name == '02-games' else 900) * sc)}")
                snap(name, app)
                app.geometry(f"{width}x{height}+10+10")
                app.update()
            else:
                snap(name, app)
        app.nb.select(app.games_tab)
        dialog_shot("03-game-detail", lambda: app.show_details(game(BASE)), (820, 760))
        app.nb.select(app.plays_tab)
        app._show_plays_pane("stats")
        dialog_shot("07-recap-card", app._open_recap_dialog, (530, 800))
        app.nb.select(app.games_tab)
        dialog_shot("10-check-out-expansions", lambda: app.on_check_out(game(BASE)))
    except Exception:
        traceback.print_exc()
    finally:
        app.after(3500, app.destroy)


app.after(2500, run)
app.mainloop()
