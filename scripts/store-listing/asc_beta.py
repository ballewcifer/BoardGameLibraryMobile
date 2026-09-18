import sys, json
from asc_common import *

version, build_no = sys.argv[1], sys.argv[2]
s = session()

r = s.get(f"{API}/v1/builds", params={
    "filter[app]": APP_ID, "filter[version]": build_no,
    "filter[preReleaseVersion.version]": version, "limit": 5})
print("builds:", r.status_code)
data = r.json().get("data", [])
if not data:
    print("build not visible yet"); sys.exit(2)
b = data[0]
state = b["attributes"]["processingState"]
print("build", b["id"], "processingState:", state, "expired:", b["attributes"].get("expired"))
if state != "VALID":
    print("still processing"); sys.exit(2)

g = s.get(f"{API}/v1/apps/{APP_ID}/betaGroups").json()["data"]
for x in g:
    print("group:", x["attributes"]["name"], "internal" if x["attributes"]["isInternalGroup"] else "external", x["id"])
grp = [x for x in g if x["attributes"]["name"] == "Beta Review"]
if not grp:
    print("no Beta Review group"); sys.exit(1)
gid = grp[0]["id"]

r = s.post(f"{API}/v1/betaGroups/{gid}/relationships/builds",
           json={"data": [{"type": "builds", "id": b["id"]}]})
print("add to group:", r.status_code, r.text[:600])
if r.status_code not in (200, 204):
    sys.exit(1)

# external groups need beta app review for a new version
r = s.get(f"{API}/v1/builds/{b['id']}/betaAppReviewSubmission")
print("existing review submission:", r.status_code, (r.json().get("data") or {}).get("attributes") if r.status_code == 200 else r.text[:200])
if r.status_code == 200 and not r.json().get("data"):
    r2 = s.post(f"{API}/v1/betaAppReviewSubmissions",
                json={"data": {"type": "betaAppReviewSubmissions",
                               "relationships": {"build": {"data": {"type": "builds", "id": b["id"]}}}}})
    print("submit for beta review:", r2.status_code, r2.text[:700])
