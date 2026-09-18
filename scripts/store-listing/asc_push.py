import re, sys
from asc_common import *

DOC = r"C:\Users\tballew\Documents\GitHub\BoardGameLibraryMobile\docs\store\apple-app-store-listing.md"
md = open(DOC, encoding="utf-8").read()
def block(prefix):
    m = re.search(r"## " + re.escape(prefix) + r"[^\n]*\n.*?```\n(.*?)\n```", md, re.S)
    return m.group(1).strip()

promo = block("Promotional text")
desc = block("Description")
keywords = block("Keywords")
whatsnew = block("What's New")
print(len(promo), len(desc), len(keywords), len(whatsnew))
assert len(promo) <= 170 and len(desc) <= 4000 and len(keywords) <= 100 and len(whatsnew) <= 4000

s = session()
vers = s.get(f"{API}/v1/apps/{APP_ID}/appStoreVersions", params={"filter[platform]": "IOS"}).json()["data"]
draft = [v for v in vers if v["attributes"]["appStoreState"] == "PREPARE_FOR_SUBMISSION"]
assert len(draft) == 1, draft
vid = draft[0]["id"]
locs = s.get(f"{API}/v1/appStoreVersions/{vid}/appStoreVersionLocalizations").json()["data"]
loc = [l for l in locs if l["attributes"]["locale"] == "en-US"][0]["id"]

def patch(attrs):
    body = {"data": {"type": "appStoreVersionLocalizations", "id": loc, "attributes": attrs}}
    r = s.patch(f"{API}/v1/appStoreVersionLocalizations/{loc}", json=body)
    return r

r = patch({"description": desc, "promotionalText": promo, "keywords": keywords})
print("text fields:", r.status_code)
if r.status_code != 200:
    print(r.text[:1000]); sys.exit(1)
r = patch({"whatsNew": whatsnew})
print("whatsNew:", r.status_code)
if r.status_code != 200:
    print(r.text[:1000])
