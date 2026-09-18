import json, sys
from asc_common import *

s = session()
r = s.get(f"{API}/v1/apps/{APP_ID}/appStoreVersions", params={"limit": 10})
print("versions:", r.status_code)
if r.status_code != 200:
    print(r.text[:800]); sys.exit(1)
out = {"versions": []}
for v in r.json()["data"]:
    a = v["attributes"]
    print(v["id"], a["versionString"], a["platform"], a["appStoreState"])
    ent = {"id": v["id"], "attributes": a, "localizations": []}
    lr = s.get(f"{API}/v1/appStoreVersions/{v['id']}/appStoreVersionLocalizations")
    if lr.status_code == 200:
        for l in lr.json()["data"]:
            ent["localizations"].append({"id": l["id"], **l["attributes"]})
    out["versions"].append(ent)
# app-level info (subtitle, name)
ir = s.get(f"{API}/v1/apps/{APP_ID}/appInfos")
if ir.status_code == 200:
    out["appInfos"] = ir.json()["data"]
json.dump(out, open(sys.argv[1], "w", encoding="utf-8"), indent=2, ensure_ascii=False)
print("saved", sys.argv[1])
