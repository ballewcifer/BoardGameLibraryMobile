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
short = unwrap(block("Short description (max 80 characters)"))
full = unwrap(block("Full description (max 4000 characters)"))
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
