import json, shutil, sqlite3, subprocess, sys
from pathlib import Path
adb, pkg = sys.argv[1], sys.argv[2]
data = f"/data/data/{pkg}"
def run(*a): return subprocess.run([adb, *a], check=True, capture_output=True, text=True).stdout.strip()
work = Path("demo/push"); work.mkdir(exist_ok=True)
shutil.copyfile("demo/phone-library.db", work / "library.db")
db = sqlite3.connect(work / "library.db")
# Covers come from files on the device, so nothing depends on the network.
covers = sorted(Path("demo/images").iterdir())
for f in covers:
    uri = f"file://{data}/files/covers/{f.name}"
    db.execute("UPDATE games SET image_url=?, thumbnail_url=? WHERE bgg_id=?", (uri, uri, int(f.stem)))
db.commit(); db.close()
run("shell", "am", "force-stop", pkg)
owner = run("shell", "stat", "-c", "%u:%g", data)
run("pull", f"{data}/databases/RKStorage", str(work / "RKStorage"))
kv = sqlite3.connect(work / "RKStorage")
kv.execute("CREATE TABLE IF NOT EXISTS catalystLocalStorage (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
settings = {"onboarding_seen": True, "seen_hints": ["friends"], "card_size": "small", "games_view": "cards"}
kv.execute("INSERT OR REPLACE INTO catalystLocalStorage VALUES ('bgl_settings', ?)", (json.dumps(settings),))
kv.commit(); kv.close()
run("shell", "rm", "-f", f"{data}/files/SQLite/library.db-wal", f"{data}/files/SQLite/library.db-shm", f"{data}/databases/RKStorage-journal")
run("push", str(work / "library.db"), f"{data}/files/SQLite/library.db")
run("push", str(work / "RKStorage"), f"{data}/databases/RKStorage")
run("push", "demo/images/.", f"{data}/files/covers")
run("shell", "chown", "-R", owner, f"{data}/files", f"{data}/databases")
run("shell", "restorecon", "-R", data)
run("shell", "monkey", "-p", pkg, "-c", "android.intent.category.LAUNCHER", "1")
print("loaded")