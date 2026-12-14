"""Build the made-up demo library used for every store and website screenshot.

    python build_demo.py

Writes  demo/demo-backup.json  (phones and tablets: Import Backup)
        demo/library.db        (desktop)
        demo/images/           (desktop covers)

demo/games.json holds public BoardGameGeek details only (no comments, ratings,
tags or people). It is made once from the desktop library, opened read-only;
after that the real library is never read again. Friends, plays and loans are
all invented here. Dates are relative to today, so rebuild before capturing.
"""
import json
import os
import shutil
import sqlite3
import subprocess
import sys
from datetime import datetime, timedelta
from pathlib import Path

KIT = Path(__file__).resolve().parent
DEMO = KIT / "demo"
REPO = Path(os.environ.get("BGL_SOURCE") or Path.home() / "Documents" / "GitHub" / "BoardGameLibrary")

GAMES = [
    68448, 173346, 230802, 266192, 295947, 13, 30549, 9209, 148228, 242302, 2651, 110327,
    439305, 207830, 253344, 363622, 363183, 367525, 36218, 178900, 163412, 169786, 199561,
    266524, 284083, 336986, 366013, 70323, 70919, 192291, 201808,
]
PUBLIC = [
    "bgg_id", "name", "year", "image_url", "thumbnail_url", "min_players", "max_players",
    "min_playtime", "max_playtime", "playing_time", "min_age", "weight", "avg_rating",
    "description", "categories", "mechanics", "designers", "publishers", "best_players",
    "is_expansion", "is_cooperative", "base_game_id", "base_game_name",
]
FRIENDS = [  # the first one is "you"
    ("Alex", "Rivera"), ("Sam", "Chen"), ("Jordan", "Blake"), ("Priya", "Patel"),
    ("Marcus", "Lee"), ("Nina", "Ortiz"), ("Ben", "Carter"), ("Maya", "Brooks"),
]
# (days ago, game id, players as friend indexes, winner index or None, scores, minutes)
PLAYS = [
    (2, 439305, [0, 1], 0, [41, 34], 25), (2, 230802, [0, 1, 3], 3, [52, 61, 74], 40),
    (5, 242302, [0, 2, 4, 5], 0, [44, 37, 31, 40], 55), (8, 266192, [1, 3, 5], 1, [88, 79, 71], 70),
    (9, 242302, [0, 1], 1, [33, 40], 35), (12, 253344, [0, 2, 3, 4], None, None, 110),
    (15, 68448, [0, 1, 2, 3, 4], 0, [58, 51, 49, 46, 40], 35), (16, 295947, [3, 5], 5, [87, 95], 30),
    (19, 2651, [0, 4, 6, 7], 4, None, 130), (22, 110327, [0, 1, 2], 0, [142, 128, 119], 105),
    (26, 242302, [0, 5, 6], 0, [46, 38, 35], 45), (29, 13, [2, 3, 4, 7], 2, [10, 8, 7, 6], 75),
    (33, 173346, [0, 3], 3, [52, 63], 30), (36, 363622, [0, 1, 6], 1, [201, 224, 176], 120),
    (40, 266192, [0, 7], 0, [92, 85], 60), (44, 207830, [0, 1, 2, 3], None, None, 10),
    (48, 30549, [3, 4, 5, 6], None, None, 45), (52, 242302, [0, 2], 0, [41, 29], 40),
    (57, 9209, [1, 4, 5, 7], 5, [121, 134, 98, 110], 65), (61, 110327, [0, 3, 4], 4, [133, 140, 151], 100),
    (68, 2651, [0, 2, 5], 0, None, 140), (75, 230802, [6, 7], 7, [58, 66], 35),
]
# (game id, friend index, days ago out, days ago returned or None, loan length in days)
LOANS = [
    (68448, 1, 75, 66, 14), (266192, 3, 52, 38, 14), (9209, 6, 41, 33, 14),
    (295947, 2, 30, None, 14),   # overdue
    (68448, 5, 6, None, 14),     # checked out
    (178900, 7, 3, None, 14),    # checked out
    (148228, 4, 5, None, 21),
]
FAVOURITES = [173346, 284083, 242302, 266192]
FAVOURITE_FRIENDS = {1, 3}        # positions in FRIENDS
UNPLAYED = [367525, 366013]
# Four games that are not owned. The Games screen lists by name, seven to a row
# when maximized, so these sit evenly: 2nd and 6th in the first row, 3rd and 5th
# in the second.
STATUSES = {207830: "wanttobuy", 452264: "preordered", 201808: "fortrade", 284083: "wishlist"}
# The preordered game has to be one that is not out yet. Check this at each
# release and swap it once it ships. (BGG: unreleased, July 2027, 1-4 players;
# the playing time is borrowed from Brass: Birmingham.)
UPCOMING = {
    "bgg_id": 452264, "name": "Brass: Pittsburgh", "year": 2027, "min_players": 1, "max_players": 4,
    "min_playtime": 60, "max_playtime": 120, "playing_time": 120, "designers": "Gavan Brown, Martin Wallace",
}

def iso(days_ago: int, hour: int = 19) -> str:
    d = datetime.now().replace(hour=hour, minute=0, second=0, microsecond=0) - timedelta(days=days_ago)
    return d.isoformat()


def public_games() -> list[dict]:
    store = DEMO / "games.json"
    if store.exists():
        return json.loads(store.read_text(encoding="utf-8"))
    real = Path(os.environ["APPDATA"]) / "BoardGameLibrary" / "library.db"
    con = sqlite3.connect(real.as_uri() + "?mode=ro", uri=True)
    con.row_factory = sqlite3.Row
    have = {r[1] for r in con.execute("PRAGMA table_info(games)")}
    cols = [c for c in PUBLIC if c in have]
    marks = ",".join("?" * len(GAMES))
    rows = con.execute(f"SELECT {','.join(cols)}, image_path FROM games WHERE bgg_id IN ({marks})", GAMES).fetchall()
    extra = con.execute(f"SELECT {','.join(cols)}, image_path FROM games WHERE base_game_id = 253344 AND own = 1 "
                        "ORDER BY name LIMIT 3").fetchall()
    games = []
    (DEMO / "images").mkdir(parents=True, exist_ok=True)
    for r in list(rows) + list(extra):
        g = {c: r[c] for c in cols}
        src = r["image_path"]
        if src and Path(src).exists():
            g["cover_file"] = f"{g['bgg_id']}{Path(src).suffix.lower()}"
            shutil.copyfile(src, DEMO / "images" / g["cover_file"])
        games.append(g)
    con.close()
    store.write_text(json.dumps(games, indent=1, ensure_ascii=False), encoding="utf-8")
    return games


def main() -> None:
    DEMO.mkdir(exist_ok=True)
    games = public_games() + [dict(UPCOMING)]
    cover = next((DEMO / "images").glob(f"{UPCOMING['bgg_id']}.*"), None)
    if cover:
        games[-1]["cover_file"] = cover.name
    ids = {g["bgg_id"] for g in games}
    full = [f"{f} {l}" for f, l in FRIENDS]

    members = [{"id": i + 1, "first_name": f, "last_name": l, "bgg_username": None, "created_at": iso(200 - i * 9),
                "is_favorite": int(i in FAVOURITE_FRIENDS)}
               for i, (f, l) in enumerate(FRIENDS)]
    rows = []
    for g in games:
        row = {k: v for k, v in g.items() if k != "cover_file"}
        status = STATUSES.get(g["bgg_id"], "own")
        row.update(own=int(status == "own"), bgg_status=status, is_favorite=int(g["bgg_id"] in FAVOURITES),
                   is_unplayed=int(g["bgg_id"] in UNPLAYED), has_insert=0, last_synced=iso(1))
        rows.append(row)
    plays = [{"game_id": gid, "played_at": iso(ago, 18 + n % 4), "player_names": ", ".join(full[i] for i in who),
              "winner": full[win] if win is not None else "All", "notes": "", "duration_minutes": mins,
              "scores": ", ".join(f"{FRIENDS[i][0]}:{s}" for i, s in zip(who, scores)) if scores else None}
             for n, (ago, gid, who, win, scores, mins) in enumerate(PLAYS) if gid in ids]
    loans = [{"game_id": gid, "user_id": who + 1, "checked_out_at": iso(out, 17),
              "returned_at": iso(back, 17) if back is not None else None,
              "due_date": iso(out - length)[:10], "notes": "",
              "first_name": FRIENDS[who][0], "last_name": FRIENDS[who][1]}
             for gid, who, out, back, length in LOANS if gid in ids]
    collections = [{"id": 1, "name": "My Collection", "bgg_username": None, "created_at": iso(200),
                    "last_synced": None, "owner_user_id": None}]
    links = [{"game_id": g["bgg_id"], "collection_id": 1} for g in games]
    custom = [{"bgg_id": r["bgg_id"], "name": r["name"], "is_favorite": r["is_favorite"], "is_unplayed": r["is_unplayed"],
               "has_insert": 0, "own": r["own"], "bgg_status": r["bgg_status"], "best_players": r.get("best_players"),
               "is_cooperative": r.get("is_cooperative")} for r in rows if r["is_favorite"] or r["is_unplayed"] or not r["own"]]

    backup = {"version": 5, "exported_at": iso(0), "members": members, "games": rows, "collections": collections,
              "game_collections": links, "plays": plays, "loans": loans, "customisations": custom}
    (DEMO / "demo-backup.json").write_text(json.dumps(backup, indent=1, ensure_ascii=False), encoding="utf-8")
    write_desktop_db(backup, games)
    print(f"{len(games)} games, {len(members)} friends, {len(plays)} plays, {len(loans)} loans")


def write_desktop_db(backup: dict, games: list[dict]) -> None:
    """Create demo/library.db with the desktop app's own schema code."""
    out = DEMO / "library.db"
    out.unlink(missing_ok=True)
    schema = DEMO / "schema.py"
    schema.write_text(
        "import sys; sys.path.insert(0, sys.argv[1])\n"
        "import db; from pathlib import Path; db.init_db(Path(sys.argv[2]))\n", encoding="utf-8")
    subprocess.run([sys.executable, "-B", str(schema), str(REPO), str(out)], check=True)
    schema.unlink()
    con = sqlite3.connect(out)
    covers = {g["bgg_id"]: str(DEMO / "images" / g["cover_file"]) for g in games if g.get("cover_file")}

    def insert(table: str, row: dict) -> None:
        cols = [c for c in (r[1] for r in con.execute(f"PRAGMA table_info({table})")) if c in row]
        con.execute(f"INSERT INTO {table} ({','.join(cols)}) VALUES ({','.join('?' * len(cols))})",
                    [row[c] for c in cols])

    for m in backup["members"]:
        insert("users", m)
    for g in backup["games"]:
        insert("games", {**g, "image_path": covers.get(g["bgg_id"])})
    for name, table in (("collections", "collections"), ("game_collections", "game_collections"),
                        ("plays", "plays"), ("loans", "loans")):
        for row in backup[name]:
            insert(table, row)
    con.commit()
    con.close()


if __name__ == "__main__":
    main()
