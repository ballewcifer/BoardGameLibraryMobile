import re, sys
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

KEY = r"C:\Users\tballew\Documents\GitHub\BoardGameLibraryMobile\credentials\google-play-service-account.json"
DOC = r"C:\Users\tballew\Documents\GitHub\BoardGameLibraryMobile\docs\store\google-play-listing.md"
PKG = "com.ballewcifer.boardgamelibrary"
BASE = f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PKG}"

md = open(DOC, encoding="utf-8").read()
def block(heading):
    m = re.search(r"## " + re.escape(heading) + r".*?```\n(.*?)\n```", md, re.S)
    return m.group(1).strip()
short = block("Short description (max 80 characters)")
full = block("Full description (max 4000 characters)")
print("short:", len(short), "full:", len(full))
assert len(short) <= 80 and len(full) <= 4000

creds = service_account.Credentials.from_service_account_file(
    KEY, scopes=["https://www.googleapis.com/auth/androidpublisher"])
s = AuthorizedSession(creds)
edit = s.post(f"{BASE}/edits", json={}).json()["id"]
r = s.put(f"{BASE}/edits/{edit}/listings/en-US",
          json={"language": "en-US", "title": "Board Game Library",
                "shortDescription": short, "fullDescription": full})
print("update listing:", r.status_code)
if r.status_code != 200:
    print(r.text[:800]); s.delete(f"{BASE}/edits/{edit}"); sys.exit(1)
r = s.post(f"{BASE}/edits/{edit}:commit")
print("commit:", r.status_code, r.text[:400])
