import json, sys
from google.oauth2 import service_account
from google.auth.transport.requests import AuthorizedSession

KEY = r"C:\Users\tballew\Documents\GitHub\BoardGameLibraryMobile\credentials\google-play-service-account.json"
PKG = "com.ballewcifer.boardgamelibrary"
BASE = f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PKG}"

creds = service_account.Credentials.from_service_account_file(
    KEY, scopes=["https://www.googleapis.com/auth/androidpublisher"])
s = AuthorizedSession(creds)

r = s.post(f"{BASE}/edits", json={})
print("create edit:", r.status_code)
if r.status_code != 200:
    print(r.text[:800]); sys.exit(1)
edit = r.json()["id"]

r = s.get(f"{BASE}/edits/{edit}/listings")
print("list listings:", r.status_code)
print(r.text[:200000] if r.status_code == 200 else r.text[:800])
json.dump(r.json() if r.status_code == 200 else {}, open(sys.argv[1], "w", encoding="utf-8"), indent=2, ensure_ascii=False)

# read-only: discard the edit
s.delete(f"{BASE}/edits/{edit}")
