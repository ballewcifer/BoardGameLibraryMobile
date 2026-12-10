"""Upload screenshots to the App Store version being prepared, replacing what's in that display type's set.

    python asc_screenshots.py APP_IPHONE_DUO shot1.png shot2.png ...

Order on the command line is the order on the App Store (max 10 per display type). Uses App Store Connect's
upload flow: reserve each file, PUT its bytes to the given upload URLs, then commit with an MD5 checksum."""
import hashlib, os, sys, time
from asc_common import *

display_type, files = sys.argv[1], sys.argv[2:]
assert 1 <= len(files) <= 10, "1 to 10 screenshots per display type"
s = session()

vers = s.get(f"{API}/v1/apps/{APP_ID}/appStoreVersions", params={"filter[platform]": "IOS"}).json()["data"]
draft = [v for v in vers if v["attributes"]["appStoreState"] == "PREPARE_FOR_SUBMISSION"]
assert len(draft) == 1, draft
vid = draft[0]["id"]
print("version", draft[0]["attributes"]["versionString"])
locs = s.get(f"{API}/v1/appStoreVersions/{vid}/appStoreVersionLocalizations").json()["data"]
loc = [l for l in locs if l["attributes"]["locale"] == "en-US"][0]["id"]

sets = s.get(f"{API}/v1/appStoreVersionLocalizations/{loc}/appScreenshotSets",
             params={"filter[screenshotDisplayType]": display_type}).json()["data"]
if sets:
    set_id = sets[0]["id"]
    for old in s.get(f"{API}/v1/appScreenshotSets/{set_id}/appScreenshots").json()["data"]:
        print("remove old", old["attributes"]["fileName"], s.delete(f"{API}/v1/appScreenshots/{old['id']}").status_code)
else:
    r = s.post(f"{API}/v1/appScreenshotSets", json={"data": {
        "type": "appScreenshotSets", "attributes": {"screenshotDisplayType": display_type},
        "relationships": {"appStoreVersionLocalization": {"data": {"type": "appStoreVersionLocalizations", "id": loc}}}}})
    print("create set", r.status_code)
    r.raise_for_status()
    set_id = r.json()["data"]["id"]

ids = []
for path in files:
    data = open(path, "rb").read()
    name = os.path.basename(path)
    r = s.post(f"{API}/v1/appScreenshots", json={"data": {
        "type": "appScreenshots", "attributes": {"fileName": name, "fileSize": len(data)},
        "relationships": {"appScreenshotSet": {"data": {"type": "appScreenshotSets", "id": set_id}}}}})
    if r.status_code != 201:
        print(name, "reserve failed", r.status_code, r.text[:500]); sys.exit(1)
    shot = r.json()["data"]
    for op in shot["attributes"]["uploadOperations"]:
        chunk = data[op["offset"]: op["offset"] + op["length"]]
        headers = {h["name"]: h["value"] for h in op["requestHeaders"]}
        u = requests.request(op["method"], op["url"], data=chunk, headers=headers)
        if u.status_code >= 300:
            print(name, "upload failed", u.status_code, u.text[:300]); sys.exit(1)
    r = s.patch(f"{API}/v1/appScreenshots/{shot['id']}", json={"data": {
        "type": "appScreenshots", "id": shot["id"],
        "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})
    print(name, "committed", r.status_code)
    ids.append(shot["id"])

# Apple processes each image; report the result (a wrong pixel size shows up here as FAILED).
for _ in range(30):
    states = []
    for sid in ids:
        a = s.get(f"{API}/v1/appScreenshots/{sid}").json()["data"]["attributes"]
        states.append((a["fileName"], a["assetDeliveryState"]["state"], a["assetDeliveryState"].get("errors")))
    if all(st[1] in ("COMPLETE", "FAILED") for st in states):
        break
    time.sleep(4)
for st in states:
    print(*st)
if any(st[1] != "COMPLETE" for st in states):
    sys.exit(1)

# Put them in the order given.
r = s.patch(f"{API}/v1/appScreenshotSets/{set_id}/relationships/appScreenshots",
            json={"data": [{"type": "appScreenshots", "id": i} for i in ids]})
print("order", r.status_code)
