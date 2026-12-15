"""Runs on a Mac: one simulator per device, loaded with the demo library, walked by Maestro.

    python ios_capture.py <path to BoardGameLibrary.app> <output folder>
"""
import json
import os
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
            work = KIT / "work" / folder
            log = dest / "maestro.log"
            with open(log, "w") as out:
                try:
                    subprocess.run(["maestro", "--device", udid, "test", "--test-output-dir", str(work),
                                    str(KIT / "maestro" / "phone.yaml")], stdout=out, stderr=subprocess.STDOUT, timeout=600)
                except subprocess.TimeoutExpired:
                    print("maestro ran out of time")
            print("\n".join(log.read_text(errors="replace").splitlines()[-40:]), flush=True)
            shots = list(work.rglob("*.png")) + list((Path.home() / ".maestro" / "tests").rglob("*.png"))
            for f in shots:
                if f.name[:2].isdigit():
                    shutil.copyfile(f, dest / f.name)
            shutil.rmtree(Path.home() / ".maestro" / "tests", ignore_errors=True)
            simctl("io", udid, "screenshot", str(dest / "_final.png"), check=False)
            print(folder, "pictures:", len([f for f in dest.glob("*.png") if f.name[0] != "_"]))
            simctl("shutdown", udid, check=False)
        except Exception as e:  # keep going: the other devices are independent
            print(f"{folder} FAILED: {e}")


if __name__ == "__main__":
    main()