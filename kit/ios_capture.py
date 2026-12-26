"""Runs on a Mac: one simulator per device, loaded with the demo library, walked by Maestro.

    python ios_capture.py <path to BoardGameLibrary.app> <output folder>
"""
import json
import os
import plistlib
import shutil
import sqlite3
import subprocess
import sys
import time
from pathlib import Path

KIT = Path(__file__).resolve().parent
APP = sys.argv[1]
OUT = Path(sys.argv[2])
BUNDLE = "com.ballewcifer.boardgamelibrary"
DEVICES = [  # folder, simulator device type, needed iOS version (prefix)
    ("iphone", "iPhone 14 Plus", "27.0"),
    ("ipad13", "iPad Pro 13-inch (M5)", "27.0"),
    ("ipad11", "iPad Pro 11-inch (M5)", "27.0"),
    ("iphone-duo", "iPhone Duo", "27.1"),
    ("iphone-duo-open", "iPhone Duo", "27.1"),
]


def run(*args, check=True) -> str:
    print(time.strftime("%H:%M:%S"), " ".join(args[:4]), flush=True)
    r = subprocess.run(args, capture_output=True, text=True, timeout=420)
    if check and r.returncode:
        raise RuntimeError(f"{args[:4]}: {r.stderr.strip() or r.stdout.strip()}")
    return r.stdout.strip()


def simctl(*args, check=True) -> str:
    return run("xcrun", "simctl", *args, check=check)


def load(udid: str) -> None:
    data = Path(simctl("get_app_container", udid, BUNDLE, "data"))
    covers = data / "Documents" / "covers"
    shutil.copytree(KIT / "demo" / "images", covers, dirs_exist_ok=True)
    sql = data / "Documents" / "SQLite"
    sql.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(KIT / "demo" / "phone-library.db", sql / "library.db")
    con = sqlite3.connect(sql / "library.db")
    for f in covers.iterdir():
        uri = f"file://{f}"
        con.execute("UPDATE games SET image_url=?, thumbnail_url=? WHERE bgg_id=?", (uri, uri, int(f.stem)))
    con.commit()
    con.close()
    store = data / "Library" / "Application Support" / BUNDLE / "RCTAsyncLocalStorage_V1"
    store.mkdir(parents=True, exist_ok=True)
    settings = {"onboarding_seen": True, "seen_hints": ["friends"], "card_size": "small", "games_view": "cards"}
    (store / "manifest.json").write_text(json.dumps({"bgl_settings": json.dumps(settings)}))


def final_shots(udid: str, dest: Path) -> None:
    """What each screen shows: a Duo has two (1 outer, 3 inner)."""
    for screen in (("1", "3") if "duo" in dest.name else ("1",)):
        try:
            simctl("io", udid, "screenshot", f"--display={screen}", str(dest / f"_final-{screen}.png"), check=False)
        except Exception as e:
            print("no picture of screen", screen, e)


def unfold(udid: str, dest: Path) -> None:
    developer = run("xcode-select", "-p")
    print(run(os.environ["DUO_UNFOLD"], udid, "0", "180", developer), flush=True)
    print(run("xcrun", "devicectl", "help", "device", "orientation", "set", check=False), flush=True)
    print(run("xcrun", "devicectl", "device", "orientation", "get", "--device", udid, check=False), flush=True)
    final_shots(udid, dest)
    for f in dest.glob("_final-*.png"):
        f.rename(dest / f.name.replace("_final", "_opened"))


def open_screens(udid: str, dest: Path, display: str = "3") -> None:
    """Jump to each screen by link: for the unfolded Duo, or when Maestro will not start."""
    prefs = Path.home() / "Library/Developer/CoreSimulator/Devices" / udid / "data/Library/Preferences"
    prefs.mkdir(parents=True, exist_ok=True)
    with open(prefs / "com.apple.launchservices.schemeapproval.plist", "wb") as f:  # no "Open in app?" prompt
        plistlib.dump({"com.apple.CoreSimulator.CoreSimulatorBridge-->bgl": BUNDLE}, f)
    simctl("launch", udid, BUNDLE)
    time.sleep(40)
    # "?tab=" and "&view=" only work in the screenshots-only build; the released app has no tab links.
    for name, route in [("01-dashboard", None), ("02-games", "/?tab=1"), ("03-play-log", "/?tab=3&view=log"),
                        ("04-leaderboard", "/?tab=3&view=leaderboard"), ("05-stats", "/?tab=3&view=stats"),
                        ("06-friends", "/?tab=2"), ("07-lending", "/?tab=4"), ("08-game-detail", "/game/230802")]:
        if route:  # start fresh on the link: a running app stayed on the dashboard
            simctl("terminate", udid, BUNDLE, check=False)
            simctl("openurl", udid, f"bgl://{route}", check=False)
        time.sleep(30)
        simctl("io", udid, "screenshot", f"--display={display}", str(dest / f"{name}.png"))
    print(dest.name, "pictures:", len([f for f in dest.glob("[0-9]*.png")]))

def main() -> None:
    types = {d["name"]: d["identifier"] for d in json.loads(simctl("list", "devicetypes", "-j"))["devicetypes"]}
    runtimes = json.loads(simctl("list", "runtimes", "-j"))["runtimes"]
    print("fold/posture commands:", [l.strip() for l in (simctl("help", check=False) + simctl("ui", check=False)).splitlines()
                                     if any(w in l.lower() for w in ("fold", "posture", "hinge"))])
    wanted = os.environ.get("ONLY", "").split()
    for folder, type_name, version in DEVICES:
        if wanted and folder not in wanted:
            continue
        print(f"===== {folder} ({type_name})", flush=True)
        try:
            runtime = next(r["identifier"] for r in runtimes
                           if r["platform"] == "iOS" and r["version"].startswith(version))
            udid = simctl("create", f"shot-{folder}", types[type_name], runtime)
            simctl("boot", udid)
            simctl("bootstatus", udid, "-b")
            simctl("install", udid, APP)
            load(udid)
            simctl("status_bar", udid, "override", "--time", "10:00", "--batteryState", "charged",
                   "--batteryLevel", "100", "--wifiBars", "3", "--cellularBars", "4", check=False)
            print("status bar now:", simctl("status_bar", udid, "list", check=False), flush=True)
            dest = OUT / folder
            dest.mkdir(parents=True, exist_ok=True)
            if folder.endswith("-open"):
                unfold(udid, dest)
            work = KIT / "work" / folder
            if folder.endswith("-open"):
                open_screens(udid, dest)
                simctl("shutdown", udid, check=False)
                continue
            log = dest / "maestro.log"
            for attempt in (1, 2):  # the driver sometimes never starts; a fresh boot clears it
              if attempt == 2:
                if list(work.rglob("0*.png")) or list((Path.home() / ".maestro" / "tests").rglob("0*.png")):
                    break
                print("no pictures, restarting the simulator", flush=True)
                simctl("shutdown", udid, check=False)
                simctl("boot", udid)
                simctl("bootstatus", udid, "-b")
              with open(log, "w") as out:
                try:
                    subprocess.run(["maestro", "--device", udid, "test", "--test-output-dir", str(work),
                                    str(KIT / "maestro" / "phone.yaml")], stdout=out, stderr=subprocess.STDOUT, timeout=420)
                except subprocess.TimeoutExpired:
                    print("maestro ran out of time")
            print("\n".join(log.read_text(errors="replace").splitlines()[-40:]), flush=True)
            shots = list(work.rglob("*.png")) + list((Path.home() / ".maestro" / "tests").rglob("*.png"))
            for f in shots:
                if f.name[:2].isdigit():
                    shutil.copyfile(f, dest / f.name)
            shutil.rmtree(Path.home() / ".maestro" / "tests", ignore_errors=True)
            if not list(dest.glob("0*.png")):
                print("Maestro gave nothing; using links", flush=True)
                open_screens(udid, dest, "1")
            final_shots(udid, dest)
            print(folder, "pictures:", len([f for f in dest.glob("*.png") if f.name[0] != "_"]))
            simctl("shutdown", udid, check=False)
        except Exception as e:  # keep going: the other devices are independent
            print(f"{folder} FAILED: {e}")


if __name__ == "__main__":
    main()