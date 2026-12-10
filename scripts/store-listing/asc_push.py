import re, sys
from asc_common import *

DOC = r"C:\Users\tballew\Documents\GitHub\BoardGameLibraryMobile\docs\store\apple-app-store-listing.md"
md = open(DOC, encoding="utf-8").read()
def block(prefix):
    m = re.search(r"## " + re.escape(prefix) + r"[^\n]*\n.*?```\n(.*?)\n```", md, re.S)
    return m.group(1).strip()

def unwrap(text):
    # The .md source hard-wraps long paragraphs for editor readability; a lone newline in there is
    # just a line-wrap, not an intentional break, and the stores render it as a literal line break.
    # Collapse those, but keep blank-line paragraph breaks and a short header line above its paragraph.
    paras = text.split("\n\n")
    out = []
    for para in paras:
        lines = [l for l in para.split("\n") if l != ""]
        if any(l.startswith(("- ", "• ")) for l in lines):
            # A list: each bullet stays on its own line; a wrapped continuation joins its bullet.
            items = []
            for l in lines:
                if l.startswith(("- ", "• ")) or not items: items.append(l)
                else: items[-1] += " " + l.strip()
            out.append("\n".join(items)); continue
        if len(lines) <= 1:
            out.append(para); continue
        first = lines[0]
        if len(first) <= 60 and not first.rstrip().endswith((".", ",", ":", ";")):
            out.append(first + "\n" + " ".join(lines[1:]))
        else:
            out.append(" ".join(lines))
    return "\n\n".join(out)

promo = unwrap(block("Promotional text"))
desc = unwrap(block("Description"))
keywords = block("Keywords")
whatsnew = unwrap(block("What's New"))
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

# App Review notes (App Store Connect → App Review Information → Notes)
notes = unwrap(block("App Review notes"))
assert len(notes) <= 4000
rd = s.get(f"{API}/v1/appStoreVersions/{vid}/appStoreReviewDetail").json().get("data")
if rd:
    r = s.patch(f"{API}/v1/appStoreReviewDetails/{rd['id']}",
                json={"data": {"type": "appStoreReviewDetails", "id": rd["id"], "attributes": {"notes": notes}}})
    print("review notes:", r.status_code)
    if r.status_code != 200:
        print(r.text[:1000])
else:
    print("no review detail on this version yet; paste the notes in App Store Connect")
